from datetime import UTC, datetime
from uuid import uuid4

import pytest

from app.db.models import RetentionAttempt, RetentionEvaluation, ReviewSession, SessionStep
from app.db.session import SessionLocal
from app.services.adaptive_pace import budget_from_observations, independent_daily_times


def test_allowed_budget_and_explicit_no_data_states():
    home = {"due_count": 5, "new_count": 0, "active_session_id": None}
    assert budget_from_observations(home, [50, 60])["status"] == "insufficient_evidence"
    assert budget_from_observations(home, [50, 60, 70])["recommended_budget_seconds"] == 600
    result = budget_from_observations(home, [90, 120, 150])
    assert result["recommended_budget_seconds"] == 900
    assert result["estimated_due_workload_seconds"] == 720
    assert result["sample_count"] == 3
    assert budget_from_observations({**home, "active_session_id": "existing"}, [])["recommended_budget_seconds"] is None
    assert budget_from_observations({**home, "due_count": 0}, [])["status"] == "nothing_due_or_new"
    assert budget_from_observations({**home, "due_count": 0, "new_count": 1}, [])["status"] == "new_material"


@pytest.mark.asyncio
async def test_only_positive_independent_latest_verified_daily_times():
    user = str(uuid4())
    async with SessionLocal() as db:
        review = ReviewSession(id=str(uuid4()), user_id=user, mode="daily", budget_seconds=600, timezone="UTC")
        db.add(review)
        await db.flush()
        for ordinal, (duration, hinted, revised) in enumerate([(40, False, False), (80, True, False),
                                                               (0, False, False), (120, False, True)]):
            step = SessionStep(id=str(uuid4()), session_id=review.id, ordinal=ordinal,
                               item_id="fixture-item", item_version=1, expected_seconds=60)
            attempt = RetentionAttempt(
                id=str(uuid4()), user_id=user, session_id=review.id, step_id=step.id,
                item_id=step.item_id, item_version=1, attempt_kind="answer", hinted=hinted,
                active_duration_seconds=duration, idempotency_key=str(uuid4()), request_hash="x",
                evaluation_status="correct", submitted_at=datetime.now(UTC))
            db.add_all([step, attempt])
            await db.flush()
            db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1, method="deterministic",
                                       status="correct", criteria_results=[], rubric_version=1))
            if revised:
                db.add(RetentionEvaluation(attempt_id=attempt.id, revision=2, method="self_check",
                                           status="correct", criteria_results=[], rubric_version=1))
        await db.flush()
        assert await independent_daily_times(db, user) == [40]
        assert await independent_daily_times(db, str(uuid4())) == []
