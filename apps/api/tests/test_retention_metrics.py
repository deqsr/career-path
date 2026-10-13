from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import select

from app.db.models import (
    RetentionAttempt, RetentionEvaluation, ReviewItemVersion, ReviewSession,
    ReviewState, SessionStep, UserLessonProgress,
)
from app.db.session import SessionLocal
from app.services.review_catalog import publish_module
from app.services.review_metrics import retention_metrics


@pytest.mark.asyncio
async def test_metrics_no_data_is_null_not_perfect() -> None:
    async with SessionLocal() as db:
        result = await retention_metrics(db, f"empty-{uuid4()}")
    assert result["sample_count"] == 0
    assert result["verified_percent"] is None
    assert result["quiz_percent"] is None


@pytest.mark.asyncio
async def test_metrics_separate_delayed_retry_and_transfer() -> None:
    user_id = str(uuid4())
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=now))
        state = ReviewState(user_id=user_id, objective_id="pc-1-conversion",
                            due_at=now, status="scheduled")
        db.add(state)
        await db.flush()
        first_item = await db.scalar(select(ReviewItemVersion).where(
            ReviewItemVersion.item_id == "pc-1-conversion-a"))
        second_item = await db.scalar(select(ReviewItemVersion).where(
            ReviewItemVersion.item_id == "pc-1-conversion-b"))
        for index, (mode, item, when, retry) in enumerate([
            ("daily", first_item, now - timedelta(days=2), False),
            ("daily", first_item, now - timedelta(days=2, hours=-1), True),
            ("practice", second_item, now, False),
        ]):
            session = ReviewSession(user_id=user_id, mode=mode, budget_seconds=600,
                                    timezone="UTC", status="completed", version=1,
                                    started_at=when, updated_at=when)
            db.add(session)
            await db.flush()
            step = SessionStep(session_id=session.id, ordinal=0, review_state_id=state.id,
                               item_id=item.item_id, item_version=1,
                               due_cycle=state.due_cycle if mode == "daily" else None,
                               expected_seconds=60, status="finished",
                               retry_of_step_id=str(uuid4()) if retry else None)
            db.add(step)
            await db.flush()
            attempt = RetentionAttempt(user_id=user_id, session_id=session.id, step_id=step.id,
                                       item_id=item.item_id, item_version=1,
                                       attempt_kind="answer", answer_payload={"kind": "choice", "option_id": "a"},
                                       active_duration_seconds=15, idempotency_key=str(uuid4()),
                                       request_hash=str(index), evaluation_status="correct", submitted_at=when)
            db.add(attempt)
            await db.flush()
            db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1,
                                       method="deterministic", status="correct", rubric_version=1,
                                       criteria_results=[]))
        await db.commit()
        result = await retention_metrics(db, user_id, now)
    assert result["sample_count"] == 3
    assert result["verified_independent"] == 1
    assert result["delayed_verified"] == 0
    assert result["transfer_on_new_variant"] == 1
    assert result["active_seconds"] == 45
