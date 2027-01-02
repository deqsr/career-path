from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.base import Base
from app.db.models import (
    RetentionAttempt,
    RetentionEvaluation,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.services.delayed_recall import delayed_recall


@pytest.mark.asyncio
async def test_inconsistent_latest_verdict_and_rubric_break_gap_without_counting():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    start = datetime.now(UTC) - timedelta(days=120)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            for user in ("owner", "other"):
                state = ReviewState(id=str(uuid4()), user_id=user, objective_id="objective",
                                    due_at=start, status="scheduled")
                db.add(state)
                history = [
                    (0, "correct", 1, "item", 0),  # legitimate baseline
                    (7, "incorrect", 1, "item", 0),  # conflicting stored verdict
                    (14, "correct", 1, "item", 0),
                    (21, "correct", 2, "item", 0),  # mismatched rubric
                    (28, "correct", 1, "item", 0),
                    (35, "correct", 1, "different", 0),  # mismatched step item
                    (42, "correct", 1, "item", 0),
                    (49, "correct", 1, "item", -1),  # feedback before answer
                    (56, "correct", 1, "item", 0),
                    (63, "correct", 1, "item", 0),  # only valid delayed success
                ] if user == "owner" else [(0, "correct", 1, "item", 0), (7, "correct", 1, "item", 0)]
                for day, stored, rubric, step_item, feedback_offset in history:
                    when = start + timedelta(days=day)
                    session = ReviewSession(id=str(uuid4()), user_id=user, mode="daily", budget_seconds=600,
                                            timezone="UTC", status="completed")
                    step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=0, review_state_id=state.id,
                                       item_id=step_item, item_version=1, expected_seconds=60)
                    attempt = RetentionAttempt(
                        id=str(uuid4()), user_id=user, session_id=session.id, step_id=step.id, item_id="item",
                        item_version=1, attempt_kind="answer", evaluation_status=stored, submitted_at=when,
                        idempotency_key=str(uuid4()), request_hash="example",
                    )
                    db.add_all([session, step, attempt])
                    if user == "owner" and day in (7, 63):
                        db.add(RetentionEvaluation(
                            attempt_id=attempt.id, revision=1, method="deterministic", status="incorrect",
                            rubric_version=1, criteria_results=[], evaluated_at=when,
                        ))
                    db.add(RetentionEvaluation(
                        attempt_id=attempt.id, revision=2 if user == "owner" and day in (7, 63) else 1,
                        method="deterministic", status="correct",
                        rubric_version=rubric, criteria_results=[], evaluated_at=when + timedelta(seconds=feedback_offset),
                    ))
            await db.commit()
            result = await delayed_recall(db, "owner")
            assert result["windows"][0]["sample_count"] == result["windows"][0]["correct"] == 1
            assert result["windows"][1]["sample_count"] == 0
            assert (await delayed_recall(db, "other"))["windows"][0]["correct"] == 1
            assert all(window["sample_count"] == 0 for window in (await delayed_recall(db, "stranger"))["windows"])
    finally:
        await engine.dispose()
