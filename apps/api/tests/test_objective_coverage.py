from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.base import Base
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
    UserLessonProgress,
)
from app.services.objective_coverage import objective_coverage


@pytest.mark.asyncio
async def test_coverage_is_current_authored_and_never_treats_missing_as_failure():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    now = datetime(2026, 10, 12, tzinfo=UTC)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add(CatalogLessonPublication(lesson_id="lesson", catalog_revision=1,
                                            editorial_status="published", published_at=now))
            db.add(UserLessonProgress(user_id="a", lesson_id="lesson", is_completed=True))
            states = {}
            for key, owner, status, private in [
                ("observed", "a", "scheduled", False), ("fresh", "a", "new", False),
                ("recent", "a", "scheduled", False), ("old", "a", "scheduled", False),
                ("suspended", "a", "suspended", False), ("foreign", "b", "new", False),
                ("private", "a", "new", True), ("stale-state", "a", "new", False),
            ]:
                db.add(LearningObjective(id=key, title=key, lesson_id="lesson", content_revision=1,
                                         owner_user_id=owner if private else None, prerequisite_lesson_ids=["lesson"]))
                state = ReviewState(id=str(uuid4()), user_id=owner, objective_id=key,
                                    active_content_revision=0 if key == "stale-state" else 1,
                                    due_at=now, status=status)
                db.add(state)
                states[key] = state.id
                for version in (1, 2) if key == "old" else (1,):
                    db.add(ReviewItemVersion(
                        item_id=f"item-{key}", version=version, objective_id=key,
                        kind="predict_output", variant_family_id=key, prompt_markdown="Example", rubric=[],
                        reference_answer="PRIVATE", explanation="Example", estimated_seconds=30,
                        publication_status="published", semantic_hash=f"{key}-{version}",
                        source_type="note" if private else "lesson", source_id="lesson",
                        owner_user_id=owner if private else None, required_lesson_ids=["lesson"],
                    ))
            for key, hinted, verdict in [("observed", False, "incorrect"),
                                          ("recent", True, "correct"), ("old", False, "correct")]:
                when = now - timedelta(days=8 if key == "old" else 1)
                session = ReviewSession(id=str(uuid4()), user_id="a", mode="daily",
                                        budget_seconds=600, timezone="UTC")
                step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=0,
                                   review_state_id=states[key], item_id=f"item-{key}",
                                   item_version=1, expected_seconds=30)
                attempt = RetentionAttempt(
                    id=str(uuid4()), user_id="a", session_id=session.id, step_id=step.id,
                    item_id=step.item_id, item_version=1, attempt_kind="answer", hinted=hinted,
                    idempotency_key=str(uuid4()), request_hash="example", evaluation_status=verdict,
                    submitted_at=when, answer_payload={"answer": "PRIVATE"},
                )
                db.add_all([session, step, attempt])
                db.add(RetentionEvaluation(
                    attempt_id=attempt.id, revision=1, method="deterministic",
                    status=verdict, criteria_results=[], rubric_version=1, evaluated_at=when,
                ))
            await db.commit()
            report = await objective_coverage(db, "a", now)
            assert report["eligible_objectives"] == 4
            assert report["with_independent_observation"] == 1
            assert report["without_independent_observation"] == 3
            assert report["without_observation_with_fresh_variant"] == 2
            assert [row["objective_id"] for row in report["suggestions"]] == ["fresh", "old"]
            assert "PRIVATE" not in str(report)
            empty = await objective_coverage(db, "stranger", now)
            assert empty["status"] == "no_eligible_objectives" and empty["eligible_objectives"] == 0
            assert empty["suggestions"] == []
    finally:
        await engine.dispose()
