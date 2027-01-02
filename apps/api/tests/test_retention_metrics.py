from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import event, select

from app.db.models import (
    CatalogLessonPublication,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewCard,
    ReviewItemVersion,
    ReviewLog,
    ReviewSession,
    ReviewState,
    SessionStep,
    UserLessonProgress,
)
from app.db.session import SessionLocal, engine
from app.services.review_catalog import publish_module
from app.services.review_metrics import retention_metrics


@pytest.mark.asyncio
async def test_metrics_no_data_is_null_not_perfect() -> None:
    async with SessionLocal() as db:
        result = await retention_metrics(db, f"empty-{uuid4()}")
    assert result["sample_count"] == 0
    assert result["accuracy_sample_count"] == 0
    assert result["verified_percent"] is None
    assert result["quiz_percent"] is None


@pytest.mark.asyncio
async def test_legacy_high_rating_does_not_become_verified_evidence() -> None:
    user_id = str(uuid4())
    async with SessionLocal() as db:
        card = ReviewCard(user_id=user_id, source_id=f"legacy-{uuid4()}",
                          prompt="Старе питання", model_answer="Стара відповідь")
        db.add(card)
        await db.flush()
        db.add(ReviewLog(user_id=user_id, card_id=card.id, rating=5,
                         old_interval_days=1, new_interval_days=10,
                         review_duration_seconds=30))
        await db.flush()
        result = await retention_metrics(db, user_id)
        assert result["sample_count"] == 0
        assert result["verified_independent"] == 0
        assert result["accuracy_sample_count"] == 0
        assert result["verified_percent"] is None
        await db.rollback()


@pytest.mark.asyncio
async def test_assisted_and_self_checked_answers_stay_out_of_independent_accuracy() -> None:
    user_id = str(uuid4())
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=now))
        state = ReviewState(user_id=user_id, objective_id="pc-1-conversion",
                            due_at=now, status="scheduled")
        db.add(state)
        await db.flush()
        for index, (method, status, hinted) in enumerate([
            ("deterministic", "correct", True),
            ("self_check", "correct", False),
            ("deterministic", "incorrect", False),
        ]):
            when = now + timedelta(minutes=index)
            review_session = ReviewSession(user_id=user_id, mode="daily", budget_seconds=600,
                                           timezone="UTC", status="completed", version=1,
                                           started_at=when, updated_at=when)
            db.add(review_session)
            await db.flush()
            step = SessionStep(session_id=review_session.id, ordinal=0, review_state_id=state.id,
                               item_id="pc-1-conversion-a", item_version=1,
                               expected_seconds=60, status="finished")
            db.add(step)
            await db.flush()
            attempt = RetentionAttempt(user_id=user_id, session_id=review_session.id,
                                       step_id=step.id, item_id=step.item_id, item_version=1,
                                       attempt_kind="answer", answer_payload={"kind": "choice", "option_id": "a"},
                                       active_duration_seconds=10, hinted=hinted,
                                       idempotency_key=str(uuid4()), request_hash=str(index),
                                       evaluation_status=status, submitted_at=when)
            db.add(attempt)
            await db.flush()
            db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1, method=method,
                                       status=status, rubric_version=1, criteria_results=[],
                                       evaluated_at=when))
        await db.flush()
        result = await retention_metrics(db, user_id, now + timedelta(minutes=2))
        assert result["sample_count"] == 3
        assert result["assisted_or_partial"] == 1
        assert result["self_checked"] == 1
        assert result["accuracy_sample_count"] == 1
        assert result["verified_independent"] == 0
        assert result["verified_percent"] == 0.0
        await db.rollback()


@pytest.mark.asyncio
async def test_metrics_do_not_count_due_items_from_withdrawn_lessons() -> None:
    user_id = str(uuid4())
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=now))
        db.add(ReviewState(user_id=user_id, objective_id="pc-1-conversion",
                           due_at=now, status="scheduled"))
        publication = await db.get(CatalogLessonPublication, "lesson-python-core-1")
        publication.editorial_status = "quarantined"
        await db.flush()
        result = await retention_metrics(db, user_id, now)
        assert result["due_objectives"] == 0
        await db.rollback()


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
                                       criteria_results=[], evaluated_at=when))
        await db.commit()
        evaluation_selects = []
        metric_selects = []

        def record_evaluation_select(_connection, _cursor, statement, _parameters, _context, _executemany):
            if statement.lstrip().lower().startswith("select"):
                metric_selects.append(statement.lower())
            if "from retention_evaluations" in statement.lower():
                evaluation_selects.append(statement)

        event.listen(engine.sync_engine, "before_cursor_execute", record_evaluation_select)
        try:
            result = await retention_metrics(db, user_id, now)
        finally:
            event.remove(engine.sync_engine, "before_cursor_execute", record_evaluation_select)
        assert len(evaluation_selects) <= 1
        assert not any("retention_attempts.answer_payload" in sql for sql in metric_selects)
        assert not any("retention_evaluations.criteria_results" in sql for sql in metric_selects)
    assert result["sample_count"] == 3
    assert result["accuracy_sample_count"] == 2
    assert result["verified_independent"] == 2
    assert result["verified_percent"] == 100.0
    assert result["delayed_verified"] == 0
    assert result["transfer_on_new_variant"] == 0  # another choice is not an application task
    assert result["active_seconds"] == 45


@pytest.mark.asyncio
async def test_delayed_recall_starts_after_previous_feedback_not_submission() -> None:
    user_id = str(uuid4())
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=now))
        state = ReviewState(user_id=user_id, objective_id="pc-1-conversion",
                            due_at=now, status="scheduled")
        db.add(state)
        await db.flush()
        for index, (submitted, evaluated, item_id) in enumerate([
            (now - timedelta(hours=25), now - timedelta(hours=23), "pc-1-conversion-a"),
            (now, now, "pc-1-conversion-b"),
        ]):
            review_session = ReviewSession(user_id=user_id, mode="daily", budget_seconds=600,
                                           timezone="UTC", status="completed", version=1,
                                           started_at=submitted, updated_at=submitted)
            db.add(review_session)
            await db.flush()
            step = SessionStep(session_id=review_session.id, ordinal=0, review_state_id=state.id,
                               item_id=item_id, item_version=1, due_cycle=state.due_cycle,
                               expected_seconds=60, status="finished")
            db.add(step)
            await db.flush()
            attempt = RetentionAttempt(user_id=user_id, session_id=review_session.id, step_id=step.id,
                                       item_id=item_id, item_version=1, attempt_kind="answer",
                                       answer_payload={"kind": "choice", "option_id": "a"},
                                       active_duration_seconds=10, idempotency_key=str(uuid4()),
                                       request_hash=str(index), evaluation_status="correct",
                                       submitted_at=submitted)
            db.add(attempt)
            await db.flush()
            db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1,
                                       method="deterministic", status="correct", rubric_version=1,
                                       criteria_results=[], evaluated_at=evaluated))
        await db.flush()

        result = await retention_metrics(db, user_id, now)
        assert result["verified_independent"] == 2
        assert result["delayed_verified"] == 0
        await db.rollback()


@pytest.mark.asyncio
async def test_interruption_and_checker_outage_are_not_knowledge_failures() -> None:
    user_id = str(uuid4())
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-1",
                                  is_completed=True, completed_at=now))
        state = ReviewState(user_id=user_id, objective_id="pc-1-conversion",
                            due_at=now, status="scheduled")
        db.add(state)
        review_session = ReviewSession(user_id=user_id, mode="daily", budget_seconds=600,
                                       timezone="UTC", status="paused", version=1,
                                       started_at=now, updated_at=now)
        db.add(review_session)
        await db.flush()
        step = SessionStep(session_id=review_session.id, ordinal=0, review_state_id=state.id,
                           item_id="pc-1-conversion-a", item_version=1,
                           expected_seconds=60, status="pending_evaluation")
        db.add(step)
        await db.flush()
        attempt = RetentionAttempt(user_id=user_id, session_id=review_session.id, step_id=step.id,
                                   item_id=step.item_id, item_version=1, attempt_kind="answer",
                                   answer_payload={"kind": "choice", "option_id": "a"},
                                   active_duration_seconds=20, idempotency_key=str(uuid4()),
                                   request_hash="outage", evaluation_status="unavailable",
                                   submitted_at=now)
        db.add(attempt)
        await db.flush()
        db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1,
                                   method="deterministic", status="unavailable", rubric_version=1,
                                   criteria_results=[], evaluated_at=now + timedelta(seconds=5)))
        await db.flush()

        result = await retention_metrics(db, user_id, now + timedelta(seconds=5))
        assert result["sample_count"] == 1
        assert result["accuracy_sample_count"] == 0
        assert result["verified_percent"] is None
        assert result["verification_errors"] == 1
        assert result["interrupted_sessions"] == 1
        assert result["active_seconds"] == 20
        assert result["evaluation_wait_seconds"] == 5
        await db.rollback()


@pytest.mark.asyncio
@pytest.mark.parametrize("application_was_seen, expected_transfer", [(False, 1), (True, 0)])
async def test_transfer_requires_a_distinct_unseen_application_item(
    application_was_seen: bool, expected_transfer: int,
) -> None:
    user_id = str(uuid4())
    now = datetime(2026, 10, 12, 12, tzinfo=UTC)
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={5})
        db.add(UserLessonProgress(user_id=user_id, lesson_id="lesson-python-core-5",
                                  is_completed=True, completed_at=now))
        state = ReviewState(user_id=user_id, objective_id="pc-5-comprehension",
                            due_at=now, status="scheduled")
        db.add(state)
        await db.flush()
        evidence = [("daily", "pc-5-comprehension-a", "deterministic", "correct")]
        if application_was_seen:
            evidence.append(("practice", "pc-5-comprehension-c", "sandbox", "incorrect"))
            evidence.append(("daily", "pc-5-comprehension-a", "deterministic", "incorrect"))
        evidence.append(("practice", "pc-5-comprehension-c", "sandbox", "correct"))
        for index, (mode, item_id, method, status) in enumerate(evidence):
            when = now - timedelta(minutes=len(evidence) - index - 1)
            review_session = ReviewSession(user_id=user_id, mode=mode, budget_seconds=600,
                                           timezone="UTC", status="completed", version=1,
                                           started_at=when, updated_at=when)
            db.add(review_session)
            await db.flush()
            step = SessionStep(session_id=review_session.id, ordinal=0, review_state_id=state.id,
                               item_id=item_id, item_version=1, expected_seconds=60,
                               status="finished")
            db.add(step)
            await db.flush()
            attempt = RetentionAttempt(user_id=user_id, session_id=review_session.id, step_id=step.id,
                                       item_id=item_id, item_version=1, attempt_kind="answer",
                                       answer_payload={"kind": "code" if mode == "practice" else "predict_output"},
                                       active_duration_seconds=20, idempotency_key=str(uuid4()),
                                       request_hash=str(index), evaluation_status=status, submitted_at=when)
            db.add(attempt)
            await db.flush()
            db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1,
                                       method=method, status=status, rubric_version=1,
                                       criteria_results=[], evaluated_at=when))
        await db.flush()

        result = await retention_metrics(db, user_id, now)
        assert result["verified_independent"] == 2
        assert result["transfer_on_new_variant"] == expected_transfer
        await db.rollback()
