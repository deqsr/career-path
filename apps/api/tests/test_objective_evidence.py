from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest

from app.db.models import (
    RetentionAttempt,
    RetentionEvaluation,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.db.session import SessionLocal
from app.services.learner_model import objective_evidence
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_objective_detail_counts_assistance_revision_and_delayed_observations():
    user = str(uuid4())
    objective_id = "pc-1-conversion"
    now = datetime.now(UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        state = ReviewState(user_id=user, objective_id=objective_id, due_at=now)
        session = ReviewSession(id=str(uuid4()), user_id=user, mode="daily", budget_seconds=600, timezone="UTC")
        db.add_all([state, session])
        await db.flush()
        for ordinal, hinted in enumerate((False, True, False)):
            when = now + timedelta(days=ordinal)
            step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=ordinal,
                               review_state_id=state.id, item_id="pc-1-conversion-a",
                               item_version=1, expected_seconds=60)
            attempt = RetentionAttempt(
                id=str(uuid4()), user_id=user, session_id=session.id, step_id=step.id,
                item_id=step.item_id, item_version=1, attempt_kind="answer", hinted=hinted,
                active_duration_seconds=20, idempotency_key=str(uuid4()), request_hash="x",
                evaluation_status="correct", submitted_at=when)
            db.add_all([step, attempt])
            await db.flush()
            db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1, method="deterministic",
                                       status="incorrect" if ordinal == 2 else "correct",
                                       criteria_results=[], rubric_version=1, evaluated_at=when))
            if ordinal == 2:
                db.add(RetentionEvaluation(attempt_id=attempt.id, revision=2, method="deterministic",
                                           status="correct", criteria_results=[], rubric_version=1,
                                           evaluated_at=when))
        await db.flush()
        [row] = await objective_evidence(db, user)
        assert row["objective_id"] == objective_id and row["title"]
        assert row["independent_attempts"] == 2 and row["independent_accuracy"] == 1
        assert row["assisted_attempts"] == 1 and row["assisted_correct"] == 1
        assert row["delayed_correct"] == 1 and row["transfer_correct"] == 0
        assert await objective_evidence(db, str(uuid4())) == []


@pytest.mark.asyncio
async def test_transfer_counts_a_new_published_practice_variant_once():
    user = str(uuid4())
    now = datetime.now(UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={5})
        state = ReviewState(user_id=user, objective_id="pc-5-comprehension", due_at=now)
        db.add(state)
        await db.flush()
        for i, (mode, item_id) in enumerate((
            ("daily", "pc-5-comprehension-a"),
            ("practice", "pc-5-comprehension-c"),
            ("practice", "pc-5-comprehension-c"),
        )):
            when = now + timedelta(minutes=i)
            session = ReviewSession(id=str(uuid4()), user_id=user, mode=mode, budget_seconds=600, timezone="UTC")
            db.add(session)
            await db.flush()
            step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=0,
                               review_state_id=state.id, item_id=item_id,
                               item_version=1, expected_seconds=60)
            attempt = RetentionAttempt(
                id=str(uuid4()), user_id=user, session_id=session.id, step_id=step.id,
                item_id=item_id, item_version=1, attempt_kind="answer",
                active_duration_seconds=20, idempotency_key=str(uuid4()), request_hash="x",
                evaluation_status="correct", submitted_at=when)
            db.add_all([step, attempt])
            await db.flush()
            db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1, method="deterministic",
                                       status="correct", criteria_results=[], rubric_version=1,
                                       evaluated_at=when))
        await db.flush()
        [row] = await objective_evidence(db, user)
        assert row["transfer_correct"] == 1
        assert row["independent_attempts"] == 3 and row["average_seconds"] == 20
