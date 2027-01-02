"""Evidence counters with explicit units and zero-sample semantics."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    QuizRun,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.services.review_session import _eligible_items


def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


async def retention_metrics(db: AsyncSession, user_id: str, now: datetime | None = None) -> dict:
    now = now or datetime.now(UTC)
    available = await _eligible_items(db, user_id, now)
    states = list((await db.execute(select(ReviewState.id, ReviewState.objective_id).where(
        ReviewState.user_id == user_id,
    ))).all())
    attempts = list((await db.execute(select(
        RetentionAttempt.id, RetentionAttempt.step_id, RetentionAttempt.session_id,
        RetentionAttempt.item_id, RetentionAttempt.item_version, RetentionAttempt.attempt_kind,
        RetentionAttempt.active_duration_seconds, RetentionAttempt.hinted,
        RetentionAttempt.revealed_before_answer, RetentionAttempt.evaluation_status,
        RetentionAttempt.submitted_at,
    ).where(
        RetentionAttempt.user_id == user_id,
    ).order_by(RetentionAttempt.submitted_at, RetentionAttempt.id))).all())
    sessions = {session.id: session for session in (await db.execute(select(ReviewSession.id, ReviewSession.mode, ReviewSession.status).where(
        ReviewSession.user_id == user_id,
    ))).all()}
    steps = {step.id: step for step in (await db.execute(select(SessionStep.id, SessionStep.review_state_id, SessionStep.retry_of_step_id,
                                                                 SessionStep.session_id, SessionStep.item_id, SessionStep.item_version).where(
        SessionStep.session_id.in_(sessions.keys())
    ))).all()} if sessions else {}
    application_items = set((await db.execute(
        select(ReviewItemVersion.item_id, ReviewItemVersion.version)
        .join(RetentionAttempt, and_(
            RetentionAttempt.item_id == ReviewItemVersion.item_id,
            RetentionAttempt.item_version == ReviewItemVersion.version,
        ))
        .where(
            RetentionAttempt.user_id == user_id,
            ReviewItemVersion.practice_only.is_(True),
        ).distinct()
    )).all())
    latest_revisions = (select(
        RetentionEvaluation.attempt_id,
        func.max(RetentionEvaluation.revision).label("revision"),
        func.min(RetentionEvaluation.evaluated_at).label("first_evaluated_at"),
    ).join(
        RetentionAttempt, RetentionEvaluation.attempt_id == RetentionAttempt.id,
    ).where(RetentionAttempt.user_id == user_id).group_by(
        RetentionEvaluation.attempt_id,
    )).subquery()
    evaluation_rows = (await db.execute(
        select(
            RetentionEvaluation.attempt_id, RetentionEvaluation.status, RetentionEvaluation.method,
            RetentionEvaluation.evaluated_at, RetentionEvaluation.rubric_version, latest_revisions.c.first_evaluated_at,
        ).join(latest_revisions, and_(
            RetentionEvaluation.attempt_id == latest_revisions.c.attempt_id,
            RetentionEvaluation.revision == latest_revisions.c.revision,
        ))
    )).all()
    evaluations = {row.attempt_id: row for row in evaluation_rows}
    first_evaluated_at = {row.attempt_id: row.first_evaluated_at for row in evaluation_rows}
    objective_by_state = {state.id: state.objective_id for state in states}
    verified = assisted = self_checked = transfer = 0
    delayed_verified = 0
    pending = 0
    active_seconds = 0
    evaluation_wait_seconds = 0
    prior_by_objective: dict[str, tuple[datetime, str]] = {}
    distinct_transfer_items: set[tuple[str, str]] = set()
    seen_items: set[str] = set()
    sample_count = 0
    accuracy_sample_count = 0
    verification_errors = 0
    for attempt in attempts:
        unseen_item = attempt.item_id not in seen_items
        seen_items.add(attempt.item_id)
        active_seconds += attempt.active_duration_seconds
        first_at = first_evaluated_at.get(attempt.id)
        if first_at is not None:
            evaluation_wait_seconds += max(0, round((_utc(first_at) - _utc(attempt.submitted_at)).total_seconds()))
        step = steps.get(attempt.step_id)
        session = sessions.get(attempt.session_id)
        if step is None or session is None:
            continue
        if session.mode not in ("daily", "practice"):
            continue
        if attempt.attempt_kind == "answer":
            sample_count += 1
        objective_id = objective_by_state.get(step.review_state_id)
        evaluation = evaluations.get(attempt.id)
        if evaluation is None or evaluation.status == "unavailable" or attempt.evaluation_status in ("pending", "disputed"):
            pending += 1 if attempt.attempt_kind == "answer" else 0
            verification_errors += 1 if attempt.attempt_kind == "answer" and evaluation is not None and evaluation.status == "unavailable" else 0
            continue
        if attempt.attempt_kind != "answer":
            continue
        independent_eligible = (evaluation.status in ("correct", "partial", "incorrect") and
                                evaluation.method in ("deterministic", "ai_rubric", "sandbox") and
                                not attempt.hinted and not attempt.revealed_before_answer and
                                step.retry_of_step_id is None)
        if independent_eligible:
            accuracy_sample_count += 1
        independent = independent_eligible and evaluation.status == "correct"
        if evaluation.method == "self_check":
            self_checked += 1
        elif independent:
            verified += 1
            # Transfer and delayed recall are observations after a previous
            # verified independent success, not after any evaluated answer.
            submitted = _utc(attempt.submitted_at)
            evaluated = _utc(evaluation.evaluated_at)
            consistent = (
                objective_id is not None
                and attempt.evaluation_status == evaluation.status
                and evaluation.rubric_version == attempt.item_version == step.item_version
                and attempt.item_id == step.item_id
                and attempt.session_id == step.session_id
                and submitted <= evaluated <= _utc(now)
            )
            if consistent:
                prior = prior_by_objective.get(objective_id)
                if (session.mode == "practice" and unseen_item
                        and (attempt.item_id, attempt.item_version) in application_items
                        and prior and prior[1] != attempt.item_id and submitted >= prior[0]
                        and (objective_id, attempt.item_id) not in distinct_transfer_items):
                    distinct_transfer_items.add((objective_id, attempt.item_id))
                    transfer += 1
                if session.mode == "daily" and prior and submitted - prior[0] >= timedelta(hours=24):
                    delayed_verified += 1
                prior_by_objective[objective_id] = (evaluated, attempt.item_id)
        elif evaluation.status in ("correct", "partial"):
            assisted += 1
    quizzes = list((await db.execute(select(QuizRun.assigned_count, QuizRun.correct_count).where(
        QuizRun.user_id == user_id, QuizRun.submitted_at.is_not(None)
    ))).all())
    quiz_answered = sum(run.assigned_count for run in quizzes)
    quiz_correct = sum(run.correct_count or 0 for run in quizzes)
    return {
        "unit": "attempts",
        "sample_count": sample_count,
        "accuracy_sample_count": accuracy_sample_count,
        "verified_independent": verified,
        "assisted_or_partial": assisted,
        "self_checked": self_checked,
        "transfer_on_new_variant": transfer,
        "delayed_verified": delayed_verified,
        "pending": pending,
        "verification_errors": verification_errors,
        "interrupted_sessions": sum(session.status in ("paused", "abandoned") for session in sessions.values()),
        "active_seconds": active_seconds,
        "evaluation_wait_seconds": evaluation_wait_seconds,
        "due_objectives": sum(candidate.status != "new" and candidate.due_at <= now
                              for candidate in available),
        "quiz_assigned": quiz_answered,
        "quiz_correct": quiz_correct,
        "quiz_percent": round(100 * quiz_correct / quiz_answered, 1) if quiz_answered else None,
        "verified_percent": None if not accuracy_sample_count else round(100 * verified / accuracy_sample_count, 1),
    }
