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
)
from app.services.weekly_review_progress import weekly_review_progress


@pytest.mark.asyncio
async def test_weekly_progress_only_counts_current_independent_verified_attempts():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    monday = datetime(2026, 10, 12, tzinfo=UTC)
    now = monday + timedelta(days=2, hours=12)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add(LearningObjective(id="obj", lesson_id="lesson", title="Example", content_revision=1))
            db.add(CatalogLessonPublication(lesson_id="lesson", catalog_revision=1,
                                            editorial_status="published", published_at=monday))
            for v in (1, 2):
                db.add(ReviewItemVersion(
                    item_id="item", version=v, objective_id="obj", kind="predict_output",
                    variant_family_id="family", prompt_markdown="Example", rubric=[],
                    reference_answer="PRIVATE", explanation="Example", estimated_seconds=30,
                    publication_status="published", semantic_hash=str(v),
                    source_type="lesson", source_id="lesson",
                ))
            # Date, version, hint, stored verdict, latest verdict, method, retry, owner
            records = [
                (monday - timedelta(microseconds=1), 2, False, "correct", "correct", "deterministic", False, "a"),
                (monday, 2, False, "correct", "correct", "deterministic", False, "a"),
                (monday + timedelta(hours=1), 2, False, "partial", "partial", "ai_rubric", False, "a"),
                (monday + timedelta(days=1), 2, False, "incorrect", "incorrect", "deterministic", False, "a"),
                (now, 2, False, "correct", "correct", "sandbox", False, "a"),
                (now + timedelta(seconds=1), 2, False, "correct", "correct", "deterministic", False, "a"),
                (monday, 2, True, "correct", "correct", "deterministic", False, "a"),
                (monday, 2, False, "correct", "incorrect", "deterministic", False, "a"),
                (monday, 1, False, "correct", "correct", "deterministic", False, "a"),
                (monday, 2, False, "correct", "correct", "self_check", False, "a"),
                (monday, 2, False, "correct", "correct", "deterministic", True, "a"),
                (monday, 2, False, "correct", "correct", "deterministic", False, "b"),
            ]
            states = {}
            for owner in ("a", "b"):
                state = ReviewState(id=str(uuid4()), user_id=owner, objective_id="obj",
                                    active_content_revision=1, due_at=monday, status="scheduled")
                db.add(state)
                states[owner] = state.id
            for when, version, hinted, verdict, latest, method, retry, owner in records:
                session = ReviewSession(id=str(uuid4()), user_id=owner, mode="daily",
                                        budget_seconds=600, timezone="UTC")
                step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=0,
                                   review_state_id=states[owner], item_id="item",
                                   item_version=version, expected_seconds=30,
                                   retry_of_step_id="previous" if retry else None)
                attempt = RetentionAttempt(
                    id=str(uuid4()), user_id=owner, session_id=session.id, step_id=step.id,
                    item_id="item", item_version=version, attempt_kind="answer", hinted=hinted,
                    idempotency_key=str(uuid4()), request_hash="example", evaluation_status=verdict,
                    submitted_at=when, answer_payload={"answer": "PRIVATE"},
                )
                db.add_all([session, step, attempt])
                for revision, status in [(1, verdict), (2, latest)]:
                    db.add(RetentionEvaluation(
                        attempt_id=attempt.id, revision=revision, method=method, status=status,
                        criteria_results=[], rubric_version=version, evaluated_at=when,
                    ))
            await db.commit()
            progress = await weekly_review_progress(db, "a", now)
            assert progress["timezone"] == "UTC"
            assert progress["week_start"] == "2026-10-12" and progress["week_end_exclusive"] == "2026-10-19"
            assert progress["independent_attempts"] == 4
            assert progress["independent_correct"] == 2
            assert [(d["independent_attempts"], d["independent_correct"]) for d in progress["days"]] == [
                (2, 1), (1, 0), (1, 1), (0, 0), (0, 0), (0, 0), (0, 0)
            ]
            assert "PRIVATE" not in str(progress)
            assert (await weekly_review_progress(db, "b", now))["independent_correct"] == 1
            assert (await weekly_review_progress(db, "stranger", now))["independent_attempts"] == 0
    finally:
        await engine.dispose()
