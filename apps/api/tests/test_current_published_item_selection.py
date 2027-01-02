"""Fresh routes must not fall back to superseded published item versions."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.schemas.assessment import RetentionQuizCreate
from app.db.base import Base
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    Lesson,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    RoadmapNode,
    SessionStep,
    UserLessonProgress,
)
from app.services.review_catalog import available_objective_ids
from app.services.review_quiz import create_quiz, quiz_snapshot
from app.services.review_session import _eligible_items, retention_home, snapshot


def item(objective, version, *, kind="choice", practice=False, required=None, published="published"):
    return ReviewItemVersion(
        item_id=objective, version=version, objective_id=objective, kind=kind,
        variant_family_id=objective, prompt_markdown=f"{objective} version {version}",
        response_spec={"options": [
            {"option_id": "a", "text": "A"}, {"option_id": "b", "text": "B"},
            {"option_id": "c", "text": "C"},
        ], "correct_option_id": "a"},
        reference_answer="Reference", explanation="Explanation",
        estimated_seconds=20, semantic_hash=f"hash-{objective}-{version}",
        source_type="lesson", source_id="lesson", practice_only=practice,
        required_lesson_ids=required or ["lesson"], publication_status=published,
    )


@pytest.mark.asyncio
async def test_fresh_routes_use_latest_published_but_old_sessions_stay_pinned():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    user = str(uuid4())
    now = datetime(2026, 1, 1, tzinfo=UTC)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with async_sessionmaker(engine, expire_on_commit=False)() as db:
            db.add(RoadmapNode(id="node", title="Module", summary="Summary", sequence=1,
                               estimated_hours=1, market_relevance="Synthetic"))
            db.add(Lesson(id="lesson", node_id="node", title="Lesson", outcome="Outcome",
                          content_markdown="Content", sequence=1))
            db.add(Lesson(id="pending", node_id="node", title="Pending", outcome="Outcome",
                          content_markdown="Content", sequence=2))
            db.add(CatalogLessonPublication(lesson_id="lesson", catalog_revision=1,
                                            editorial_status="published", published_at=now))
            db.add(UserLessonProgress(user_id=user, lesson_id="lesson", is_completed=True))
            states = {}
            for key in ("practice", "stable", "blocked"):
                db.add(LearningObjective(id=key, lesson_id="lesson", title=key))
                state = ReviewState(user_id=user, objective_id=key, status="scheduled",
                                    due_at=now - timedelta(days=1))
                db.add(state)
                states[key] = state
                db.add(item(key, 1))
            await db.flush()
            old_daily = ReviewSession(user_id=user, mode="daily", budget_seconds=600, timezone="UTC")
            db.add(old_daily)
            await db.flush()
            db.add(SessionStep(session_id=old_daily.id, ordinal=0, review_state_id=states["practice"].id,
                               item_id="practice", item_version=1, expected_seconds=20))
            await db.commit()

            assert {(c.item_id, c.item_version) for c in await _eligible_items(db, user, now)} == {
                ("practice", 1), ("stable", 1), ("blocked", 1),
            }
            quiz_request = RetentionQuizCreate(mode="learning", module_id="node", limit=10)
            old_quiz = await create_quiz(db, user, quiz_request)
            assert {q["item_id"] for q in old_quiz["questions"]} == {"practice", "stable", "blocked"}

            # Publish immutable successors without deleting or mutating assigned versions.
            db.add(item("practice", 2, kind="short_answer", practice=True))
            db.add(item("blocked", 2, required=["lesson", "pending"]))
            db.add(item("stable", 2, published="draft"))
            await db.commit()

            assert {(c.item_id, c.item_version) for c in await _eligible_items(db, user, now)} == {
                ("stable", 1),
            }
            assert {(c.item_id, c.item_version) for c in await _eligible_items(
                db, user, now, include_practice_only=True
            )} == {("practice", 2), ("stable", 1)}
            assert await available_objective_ids(
                db, {"practice", "stable", "blocked"}, {"lesson"}, code_enabled=True,
            ) == {"practice", "stable"}
            home = await retention_home(db, user, now)
            assert home["due_count"] == 1
            assert home["quiz_modules"] == [{"module_id": "node", "title": "Module", "question_count": 1}]
            fresh_quiz = await create_quiz(db, user, quiz_request)
            assert [q["item_id"] for q in fresh_quiz["questions"]] == ["stable"]

            # Already assigned runs must still show their exact immutable versions.
            resumed_daily = await snapshot(db, user, old_daily.id)
            assert resumed_daily["next_step"]["version"] == 1
            assert resumed_daily["next_step"]["prompt_markdown"] == "practice version 1"
            resumed_quiz = await quiz_snapshot(db, user, old_quiz["id"])
            assert resumed_quiz == old_quiz
    finally:
        await engine.dispose()
