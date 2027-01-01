from datetime import UTC, datetime
from uuid import uuid4

import pytest

from app.db.models import (
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.db.session import SessionLocal
from app.services.learner_model import objective_mastery
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_only_independent_attempts_count() -> None:
    user_id = str(uuid4())
    now = datetime.now(UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        objective = await db.get(LearningObjective, "pc-1-conversion")
        state = ReviewState(user_id=user_id, objective_id=objective.id, due_at=now,
                            status="scheduled", active_content_revision=1)
        session = ReviewSession(id=str(uuid4()), user_id=user_id, mode="daily",
                                budget_seconds=600, timezone="UTC")
        db.add_all([state, session])
        await db.flush()
        for ordinal, (hinted, verdict) in enumerate([(False, "correct"), (True, "correct")]):
            step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=ordinal,
                               review_state_id=state.id, item_id="pc-1-conversion-a",
                               item_version=1, expected_seconds=60)
            attempt = RetentionAttempt(
                id=str(uuid4()), user_id=user_id, session_id=session.id, step_id=step.id,
                item_id=step.item_id, item_version=1, attempt_kind="answer", hinted=hinted,
                active_duration_seconds=20, idempotency_key=str(uuid4()), request_hash="x",
                evaluation_status=verdict)
            db.add_all([step, attempt])
            await db.flush()
            db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1, method="deterministic",
                                       status=verdict, criteria_results=[], rubric_version=1))
        await db.commit()
        assert await objective_mastery(db, user_id) == [
            {"objective_id": objective.id, "attempts": 1, "accuracy": 1.0, "average_seconds": 20}
        ]
