from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi import HTTPException
from pydantic import ValidationError
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.schemas.retention import PracticeSessionCreate
from app.db.base import Base
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    RetentionAttempt,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
    UserLessonProgress,
)
from app.services.review_session import start_practice


def test_selected_scope_validation_preserves_existing_contract():
    assert PracticeSessionCreate(mode="practice", objective_id="a").objective_ids is None
    assert PracticeSessionCreate(mode="practice", module_id="all").limit == 5
    assert PracticeSessionCreate(mode="practice", objective_id="a", module_id="all").objective_id == "a"
    assert PracticeSessionCreate(mode="practice", objective_ids=["b", "a"]).objective_ids == ["b", "a"]
    for invalid in [
        {"objective_ids": ["a"]}, {"objective_ids": ["a", "a"]},
        {"objective_ids": ["a", "b"], "limit": 1},
        {"objective_ids": ["a", "b"], "objective_id": "a"},
        {"objective_ids": ["a", "b"], "module_id": "all"},
        {"objective_ids": ["a", "b", "c", "d", "e", "f"]},
    ]:
        with pytest.raises(ValidationError):
            PracticeSessionCreate(mode="practice", **invalid)


@pytest.mark.asyncio
async def test_selected_practice_preserves_order_and_all_or_nothing():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    now = datetime.now(UTC)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add(CatalogLessonPublication(lesson_id="lesson", catalog_revision=1,
                                            editorial_status="published", published_at=now))
            for user in ("owner", "legacy", "legacy2"):
                db.add(UserLessonProgress(user_id=user, lesson_id="lesson", is_completed=True))
            states = {}
            for key, owner, status, private in [
                ("a", "owner", "new", False), ("b", "owner", "new", False),
                ("foreign", "other", "new", False), ("private", "owner", "new", True),
                ("suspended", "owner", "suspended", False), ("stale", "owner", "new", False),
                ("recent", "owner", "new", False), ("not-enrolled", None, "new", False),
            ]:
                db.add(LearningObjective(id=key, title=key, lesson_id="lesson", content_revision=1,
                                         owner_user_id=owner if private else None,
                                         prerequisite_lesson_ids=["lesson"]))
                if owner:
                    state = ReviewState(id=str(uuid4()), user_id=owner, objective_id=key,
                                        active_content_revision=0 if key == "stale" else 1,
                                        due_at=now, status=status)
                    db.add(state)
                    states[key] = state.id
                db.add(ReviewItemVersion(
                    item_id=f"item-{key}", version=1, objective_id=key, kind="predict_output",
                    variant_family_id=key, prompt_markdown="Example", rubric=[],
                    reference_answer="PRIVATE", explanation="Example", estimated_seconds=30,
                    publication_status="published", semantic_hash=key,
                    source_type="note" if private else "lesson", source_id="lesson",
                    owner_user_id=owner if private else None, required_lesson_ids=["lesson"],
                ))
            expired = ReviewSession(id=str(uuid4()), user_id="owner", mode="practice",
                                    budget_seconds=0, timezone="UTC", status="active",
                                    started_at=now - timedelta(days=8), updated_at=now - timedelta(days=8))
            history = ReviewSession(id=str(uuid4()), user_id="owner", mode="daily",
                                    budget_seconds=600, timezone="UTC", status="completed")
            step = SessionStep(id=str(uuid4()), session_id=history.id, ordinal=0,
                               review_state_id=states["recent"], item_id="item-recent",
                               item_version=1, expected_seconds=30)
            db.add_all([expired, history, step, RetentionAttempt(
                id=str(uuid4()), user_id="owner", session_id=history.id, step_id=step.id,
                item_id=step.item_id, item_version=1, attempt_kind="answer",
                evaluation_status="correct", submitted_at=now - timedelta(days=1),
                idempotency_key=str(uuid4()), request_hash="example",
            )])
            await db.commit()
            before_states = await db.scalar(select(func.count()).select_from(ReviewState))
            before_sessions = await db.scalar(select(func.count()).select_from(ReviewSession))
            before_steps = await db.scalar(select(func.count()).select_from(SessionStep))
            for unavailable in ("foreign", "private", "suspended", "stale", "recent", "not-enrolled", "missing"):
                with pytest.raises(HTTPException) as error:
                    await start_practice(db, "owner", PracticeSessionCreate(
                        mode="practice", objective_ids=["a", unavailable]), now)
                assert error.value.status_code == 409
                assert error.value.detail == {"code": "selected_practice_unavailable"}
                assert expired.status == "active" and not db.dirty and not db.new
                assert await db.scalar(select(func.count()).select_from(ReviewState)) == before_states
                assert await db.scalar(select(func.count()).select_from(ReviewSession)) == before_sessions
                assert await db.scalar(select(func.count()).select_from(SessionStep)) == before_steps
            receipt, created = await start_practice(db, "owner", PracticeSessionCreate(
                mode="practice", objective_ids=["b", "a"]), now)
            assert created and expired.status == "abandoned"
            items = (await db.scalars(select(SessionStep.item_id).where(
                SessionStep.session_id == receipt["id"]).order_by(SessionStep.ordinal))).all()
            assert items == ["item-b", "item-a"]
            assert receipt["initial_count"] == 2 and receipt["next_step"]["item_id"] == "item-b"
            existing, created = await start_practice(db, "owner", PracticeSessionCreate(
                mode="practice", objective_ids=["a", "missing"]), now)
            assert not created and existing["id"] == receipt["id"]
            single, created = await start_practice(db, "legacy", PracticeSessionCreate(
                mode="practice", objective_id="a", limit=1), now)
            assert created and single["initial_count"] == 1 and single["next_step"]["item_id"] == "item-a"
            # Existing broad module/all contract still resumes the active practice.
            same, created = await start_practice(db, "legacy", PracticeSessionCreate(
                mode="practice", module_id="all"), now)
            assert not created and same["id"] == single["id"]
            broad, created = await start_practice(db, "legacy2", PracticeSessionCreate(
                mode="practice", module_id="all", limit=2), now)
            assert created and broad["initial_count"] == 2
    finally:
        await engine.dispose()
