from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from fastapi import HTTPException
from sqlalchemy import event, func, select

from app.api.schemas.retention import AIConnection, DisputeInput, ReevaluateInput
from app.core.config import get_settings
from app.db.models import (
    CycleFinalization,
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    RewardClaim,
    SessionStep,
    User,
    UserLessonProgress,
    XPTransaction,
)
from app.db.session import SessionLocal
from app.services.recall_grader import GradeResult
from app.services.review_catalog import publish_module
from app.services.review_progress import finalize_session
from app.services.review_session import dispute_attempt, reevaluate_attempt, snapshot


@pytest.mark.asyncio
async def test_verified_cycle_rewards_once_and_uses_explicit_clock() -> None:
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    user_id = str(uuid4())
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(User(id=user_id, email=f"{user_id}@test.invalid", password_hash="x", xp=0, level=1))
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=now))
        objective = await db.get(LearningObjective, "pc-1-conversion")
        state = ReviewState(user_id=user_id, objective_id=objective.id,
                            due_at=now, status="scheduled", active_content_revision=1)
        db.add(state)
        db.add(ReviewSession(id="reward-session", user_id=user_id, mode="daily",
                             budget_seconds=600, timezone="UTC", status="active", version=1))
        await db.flush()
        item = await db.scalar(select(ReviewItemVersion).where(ReviewItemVersion.item_id == "pc-1-conversion-a"))
        step = SessionStep(id="reward-step", session_id="reward-session", ordinal=0,
                           review_state_id=state.id, item_id=item.item_id, item_version=1,
                           due_cycle=state.due_cycle, expected_seconds=60, status="feedback")
        db.add(step)
        attempt = RetentionAttempt(id="reward-attempt", user_id=user_id, session_id="reward-session",
                                   step_id=step.id, item_id=item.item_id, item_version=1,
                                   attempt_kind="answer", answer_payload={"kind": "choice", "option_id": item.response_spec["correct_option_id"]},
                                   answer_hash="a", active_duration_seconds=30,
                                   effort="hard",
                                   idempotency_key=str(uuid4()), request_hash="a", evaluation_status="correct")
        db.add(attempt)
        db.add(RetentionEvaluation(id="reward-evaluation", attempt_id=attempt.id, revision=1,
                                   method="deterministic", status="correct", criteria_results=[],
                                   rubric_version=1))
        await db.commit()
        state_id, original_cycle = state.id, state.due_cycle
        session = await db.get(ReviewSession, "reward-session")
        # SQLite's permissive test schema can mask immediate FK ordering errors.
        # Observe actual SQL inserts on this transaction's connection, not ORM
        # add() order, so the PostgreSQL receipt cannot reference pending parents.
        connection = (await db.connection()).sync_connection
        inserted = []

        def record_insert(_conn, _cursor, _statement, _parameters, context, _executemany):
            if context.isinsert:
                inserted.append(context.compiled.statement.table.name)

        event.listen(connection, "before_cursor_execute", record_insert)
        try:
            first = await finalize_session(db, session, now)
        finally:
            event.remove(connection, "before_cursor_execute", record_insert)
        assert first["xp_awarded"] == 10
        assert inserted.index("xp_transactions") < inserted.index("reward_claims")
        assert inserted.index("cycle_finalizations") < inserted.index("reward_claims")

        # Both ordered flushes must remain inside the caller's transaction.
        await db.rollback()
        assert (await db.get(User, user_id)).xp == 0
        state = await db.get(ReviewState, state_id)
        assert state.due_cycle == original_cycle
        for model in (XPTransaction, CycleFinalization, RewardClaim):
            assert await db.scalar(select(func.count(model.id)).where(model.user_id == user_id)) == 0

        session = await db.get(ReviewSession, "reward-session")
        first = await finalize_session(db, session, now)
        await db.commit()
        second = await finalize_session(db, session, now)
        await db.commit()
        assert first["xp_awarded"] == 10
        assert state.interval_days == 1
        assert second["xp_awarded"] == 0
        assert (await db.get(User, user_id)).xp == 10
        claim = (await db.scalars(select(RewardClaim).where(RewardClaim.user_id == user_id))).one()
        transaction = (await db.scalars(select(XPTransaction).where(XPTransaction.user_id == user_id))).one()
        finalization = (await db.scalars(select(CycleFinalization).where(CycleFinalization.user_id == user_id))).one()
        assert claim.xp_transaction_id == transaction.id
        assert claim.finalization_id == finalization.id
        assert claim.amount == transaction.amount == 10
        assert claim.due_cycle == finalization.due_cycle == original_cycle
        assert transaction.source_type == "retention"
        assert transaction.source_id == claim.objective_id
        assert finalization.evidence_kind == "verified"


@pytest.mark.asyncio
async def test_superseded_catalog_cycle_cannot_advance_schedule_or_award_xp() -> None:
    now = datetime(2026, 11, 1, 12, tzinfo=UTC)
    user_id, session_id, step_id, attempt_id = (str(uuid4()) for _ in range(4))
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(User(id=user_id, email=f"{user_id}@test.invalid", password_hash="x", xp=0, level=1))
        state = ReviewState(user_id=user_id, objective_id="pc-1-conversion",
                            due_at=now, due_cycle="new-content-cycle", status="scheduled",
                            active_content_revision=2)
        db.add(state)
        db.add(ReviewSession(id=session_id, user_id=user_id, mode="daily",
                             budget_seconds=600, timezone="UTC", status="completed", version=1))
        await db.flush()
        item = await db.scalar(select(ReviewItemVersion).where(
            ReviewItemVersion.item_id == "pc-1-conversion-a", ReviewItemVersion.version == 1))
        db.add(SessionStep(id=step_id, session_id=session_id, ordinal=0,
                           review_state_id=state.id, item_id=item.item_id, item_version=1,
                           due_cycle="old-content-cycle", expected_seconds=60, status="finished"))
        db.add(RetentionAttempt(id=attempt_id, user_id=user_id, session_id=session_id,
                                step_id=step_id, item_id=item.item_id, item_version=1,
                                attempt_kind="answer", answer_payload={"kind": "choice", "option_id": item.response_spec["correct_option_id"]},
                                answer_hash="a", active_duration_seconds=20,
                                idempotency_key=str(uuid4()), request_hash="a", evaluation_status="correct"))
        db.add(RetentionEvaluation(attempt_id=attempt_id, revision=1, method="deterministic",
                                   status="correct", criteria_results=[], rubric_version=1))
        await db.commit()
        summary = await finalize_session(db, await db.get(ReviewSession, session_id), now)
        await db.commit()
        await db.refresh(state)
        assert summary["finalized"] == summary["xp_awarded"] == 0
        assert state.due_cycle == "new-content-cycle" and state.due_at.replace(tzinfo=UTC) == now
        assert (await db.get(User, user_id)).xp == 0
        assert await db.scalar(select(func.count(CycleFinalization.id)).where(
            CycleFinalization.user_id == user_id)) == 0


@pytest.mark.asyncio
async def test_unavailable_retry_does_not_finalize_earlier_failure() -> None:
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    user_id, session_id = str(uuid4()), str(uuid4())
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        state = ReviewState(user_id=user_id, objective_id="pc-3-none", due_at=now,
                            status="scheduled", active_content_revision=1)
        db.add(state)
        db.add(ReviewSession(id=session_id, user_id=user_id, mode="daily",
                             budget_seconds=600, timezone="UTC", status="completed", version=1))
        await db.flush()
        original_cycle = state.due_cycle
        for ordinal, item_id, status in ((0, "pc-3-none-a", "incorrect"),
                                         (1, "pc-3-none-b", "unavailable")):
            step_id, attempt_id = str(uuid4()), str(uuid4())
            db.add(SessionStep(id=step_id, session_id=session_id, ordinal=ordinal,
                               review_state_id=state.id, item_id=item_id, item_version=1,
                               due_cycle=original_cycle, expected_seconds=60, status="feedback"))
            db.add(RetentionAttempt(id=attempt_id, user_id=user_id, session_id=session_id,
                                    step_id=step_id, item_id=item_id, item_version=1,
                                    attempt_kind="answer", answer_payload={"kind": "short_answer", "text": "answer"},
                                    answer_hash="a", active_duration_seconds=20,
                                    submitted_at=now + timedelta(seconds=ordinal),
                                    idempotency_key=str(uuid4()), request_hash="a", evaluation_status=status))
            db.add(RetentionEvaluation(attempt_id=attempt_id, revision=1, method="ai_rubric",
                                       status=status, criteria_results=[], rubric_version=1))
        await db.commit()

        result = await finalize_session(db, await db.get(ReviewSession, session_id), now)
        await db.commit()
        assert result["pending"] == 1
        await db.refresh(state)
        assert state.due_cycle == original_cycle
        assert await db.scalar(select(func.count(CycleFinalization.id)).where(
            CycleFinalization.state_id == state.id,
        )) == 0


@pytest.mark.asyncio
async def test_dispute_compensates_xp_and_reevaluation_reawards_once(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_ai_grading_enabled", True)
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    user_id = str(uuid4())
    session_id = str(uuid4())
    step_id = str(uuid4())
    attempt_id = str(uuid4())
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(User(id=user_id, email=f"{user_id}@test.invalid", password_hash="x", xp=0, level=1))
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-3",
                                  is_completed=True, completed_at=now))
        state = ReviewState(user_id=user_id, objective_id="pc-3-none", due_at=now,
                            status="scheduled", active_content_revision=1)
        db.add(state)
        db.add(ReviewSession(id=session_id, user_id=user_id, mode="daily",
                             budget_seconds=600, timezone="UTC", status="completed", version=1))
        await db.flush()
        item = await db.scalar(select(ReviewItemVersion).where(ReviewItemVersion.item_id == "pc-3-none-a"))
        step = SessionStep(id=step_id, session_id=session_id, ordinal=0, review_state_id=state.id,
                           item_id=item.item_id, item_version=1, due_cycle=state.due_cycle,
                           expected_seconds=60, status="feedback")
        db.add(step)
        attempt = RetentionAttempt(id=attempt_id, user_id=user_id, session_id=session_id, step_id=step_id,
                                   item_id=item.item_id, item_version=1, attempt_kind="answer",
                                   answer_payload={"kind": "short_answer", "text": "None means no value"},
                                   answer_hash="a", active_duration_seconds=20,
                                   idempotency_key=str(uuid4()), request_hash="a", evaluation_status="correct")
        db.add(attempt)
        db.add(RetentionEvaluation(attempt_id=attempt_id, revision=1, method="ai_rubric", status="correct",
                                   criteria_results=[], rubric_version=1))
        await db.commit()
        await finalize_session(db, await db.get(ReviewSession, session_id), now)
        await db.commit()
        assert (await db.get(User, user_id)).xp == 10
        with pytest.raises(HTTPException) as foreign:
            await dispute_attempt(db, str(uuid4()), attempt_id,
                                  DisputeInput(expected_version=1, reason="Оцінка сумнівна"))
        assert foreign.value.status_code == 404
        disputed = await dispute_attempt(db, user_id, attempt_id,
                                         DisputeInput(expected_version=1, reason="Оцінка сумнівна"))
        assert disputed["evaluation_status"] == "disputed"
        assert (await db.get(User, user_id)).xp == 0
        assert (await db.get(ReviewState, state.id)).status == "suspended"
        disputed_summary = (await snapshot(db, user_id, session_id))["summary"]
        assert disputed_summary["independent"] == 0
        assert disputed_summary["pending"] == 1
        assert disputed_summary["xp_awarded"] == 0
        with pytest.raises(HTTPException) as stale:
            await dispute_attempt(db, user_id, attempt_id,
                                  DisputeInput(expected_version=1, reason="Оцінка сумнівна"))
        assert stale.value.status_code == 409
        from app.services import recall_grader

        async def grade(*_args, **_kwargs):
            return GradeResult("correct", [], "Підтверджено", "test-model")

        monkeypatch.setattr(recall_grader, "grade_short_answer", grade)
        payload = ReevaluateInput(expected_version=2, ai_consent=True, ai_connection=AIConnection(
            api_base_url="http://localhost:20128/v1", model="test", api_key="secret"))
        monkeypatch.setattr(get_settings(), "retention_ai_grading_enabled", False)
        gated = await reevaluate_attempt(db, user_id, attempt_id, payload)
        assert gated["evaluation_status"] == "disputed"
        assert gated["retryable"] is False
        monkeypatch.setattr(get_settings(), "retention_ai_grading_enabled", True)
        corrected = await reevaluate_attempt(db, user_id, attempt_id, payload)
        assert corrected["evaluation_status"] == "correct"
        assert (await db.get(User, user_id)).xp == 10
        claim = await db.scalar(select(RewardClaim).where(RewardClaim.user_id == user_id))
        assert claim.amount == 10
        assert (await db.get(ReviewState, state.id)).status == "scheduled"
        corrected_summary = (await snapshot(db, user_id, session_id))["summary"]
        assert corrected_summary["independent"] == 1
        assert corrected_summary["xp_awarded"] == 10
        assert await db.scalar(select(func.count(RetentionEvaluation.id)).where(
            RetentionEvaluation.attempt_id == attempt_id)) == 3


@pytest.mark.asyncio
async def test_disputed_early_attempt_recomputes_entire_retry_cycle(monkeypatch) -> None:
    monkeypatch.setattr(get_settings(), "retention_ai_grading_enabled", True)
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    user_id, session_id = str(uuid4()), str(uuid4())
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        db.add(User(id=user_id, email=f"{user_id}@test.invalid", password_hash="x", xp=0, level=1))
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-3",
                                  is_completed=True, completed_at=now))
        state = ReviewState(user_id=user_id, objective_id="pc-3-none", due_at=now,
                            status="scheduled", active_content_revision=1)
        db.add(state)
        db.add(ReviewSession(id=session_id, user_id=user_id, mode="daily",
                             budget_seconds=600, timezone="UTC", status="completed", version=1))
        await db.flush()
        attempt_ids = []
        for ordinal, item_id, status in ((0, "pc-3-none-a", "incorrect"),
                                         (1, "pc-3-none-b", "correct")):
            item = await db.scalar(select(ReviewItemVersion).where(ReviewItemVersion.item_id == item_id))
            step_id, attempt_id = str(uuid4()), str(uuid4())
            db.add(SessionStep(id=step_id, session_id=session_id, ordinal=ordinal,
                               review_state_id=state.id, item_id=item_id, item_version=1,
                               due_cycle=state.due_cycle, expected_seconds=60, status="feedback"))
            db.add(RetentionAttempt(id=attempt_id, user_id=user_id, session_id=session_id,
                                    step_id=step_id, item_id=item_id, item_version=1,
                                    attempt_kind="answer", answer_payload={"kind": "short_answer", "text": "None means no value"},
                                    answer_hash="a", active_duration_seconds=20,
                                    submitted_at=now + timedelta(seconds=ordinal),
                                    idempotency_key=str(uuid4()), request_hash="a", evaluation_status=status))
            db.add(RetentionEvaluation(attempt_id=attempt_id, revision=1, method="ai_rubric",
                                       status=status, criteria_results=[], rubric_version=item.version))
            attempt_ids.append(attempt_id)
        await db.commit()
        await finalize_session(db, await db.get(ReviewSession, session_id), now)
        await db.commit()
        assert (await db.get(User, user_id)).xp == 0
        await dispute_attempt(db, user_id, attempt_ids[0],
                              DisputeInput(expected_version=1, reason="Неправильна оцінка"))
        disputed_summary = (await snapshot(db, user_id, session_id))["summary"]
        assert disputed_summary["pending"] == 1
        assert disputed_summary["independent"] == 0
        from app.services import recall_grader

        async def grade(*_args, **_kwargs):
            return GradeResult("correct", [], "Підтверджено", "test-model")

        monkeypatch.setattr(recall_grader, "grade_short_answer", grade)
        await reevaluate_attempt(db, user_id, attempt_ids[0], ReevaluateInput(
            expected_version=2, ai_consent=True, ai_connection=AIConnection(
                api_base_url="http://localhost:20128/v1", model="test", api_key="secret")))
        corrected_summary = (await snapshot(db, user_id, session_id))["summary"]
        assert corrected_summary["independent"] == 0
        assert corrected_summary["assisted"] == 1
        assert corrected_summary["xp_awarded"] == 0
        assert len(corrected_summary["scheduled"]) == 1
        await db.refresh(state)
        scheduled_at = datetime.fromisoformat(corrected_summary["scheduled"][0]["due_at"])
        assert scheduled_at.replace(tzinfo=None) == state.due_at.replace(tzinfo=None)
        assert (await db.get(User, user_id)).xp == 0
