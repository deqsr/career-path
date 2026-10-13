"""Evidence counters with explicit units and zero-sample semantics."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    LearningObjective, QuizRun, RetentionAttempt, RetentionEvaluation,
    ReviewSession, ReviewState, SessionStep,
)


def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


async def retention_metrics(db: AsyncSession, user_id: str, now: datetime | None = None) -> dict:
    now = now or datetime.now(UTC)
    states = list((await db.scalars(select(ReviewState).where(
        ReviewState.user_id == user_id,
    ))).all())
    attempts = list((await db.scalars(select(RetentionAttempt).where(
        RetentionAttempt.user_id == user_id,
    ).order_by(RetentionAttempt.submitted_at, RetentionAttempt.id))).all())
    sessions = {session.id: session for session in (await db.scalars(select(ReviewSession).where(
        ReviewSession.user_id == user_id,
    ))).all()}
    steps = {step.id: step for step in (await db.scalars(select(SessionStep).where(
        SessionStep.session_id.in_(sessions.keys())
    ))).all()} if sessions else {}
    objective_by_state = {state.id: state.objective_id for state in states}
    verified = assisted = self_checked = transfer = 0
    delayed_verified = 0
    pending = 0
    active_seconds = 0
    prior_by_objective: dict[str, tuple[datetime, str]] = {}
    distinct_transfer_items: set[tuple[str, str]] = set()
    sample_count = 0
    for attempt in attempts:
        active_seconds += attempt.active_duration_seconds
        step = steps.get(attempt.step_id)
        session = sessions.get(attempt.session_id)
        if step is None or session is None:
            continue
        if session.mode not in ("daily", "practice"):
            continue
        if attempt.attempt_kind == "answer":
            sample_count += 1
        objective_id = objective_by_state.get(step.review_state_id)
        evaluation = await db.scalar(select(RetentionEvaluation).where(
            RetentionEvaluation.attempt_id == attempt.id
        ).order_by(RetentionEvaluation.revision.desc()))
        if evaluation is None or evaluation.status == "unavailable" or attempt.evaluation_status in ("pending", "disputed"):
            pending += 1 if attempt.attempt_kind == "answer" else 0
            continue
        if attempt.attempt_kind != "answer":
            continue
        independent = (evaluation.status == "correct" and evaluation.method in
                       ("deterministic", "ai_rubric", "sandbox") and
                       not attempt.hinted and not attempt.revealed_before_answer and
                       step.retry_of_step_id is None)
        if evaluation.method == "self_check":
            self_checked += 1
        elif independent and session.mode == "practice":
            prior = prior_by_objective.get(objective_id) if objective_id else None
            if (objective_id and prior and prior[1] != attempt.item_id
                    and (objective_id, attempt.item_id) not in distinct_transfer_items):
                distinct_transfer_items.add((objective_id, attempt.item_id))
                transfer += 1
        elif independent:
            verified += 1
            prior = prior_by_objective.get(objective_id) if objective_id else None
            if prior and _utc(attempt.submitted_at) - prior[0] >= timedelta(hours=24):
                delayed_verified += 1
        elif evaluation.status in ("correct", "partial"):
            assisted += 1
        if objective_id:
            prior_by_objective[objective_id] = (_utc(attempt.submitted_at), attempt.item_id)
    quizzes = list((await db.scalars(select(QuizRun).where(
        QuizRun.user_id == user_id, QuizRun.submitted_at.is_not(None)
    ))).all())
    quiz_answered = sum(run.assigned_count for run in quizzes)
    quiz_correct = sum(run.correct_count or 0 for run in quizzes)
    return {
        "unit": "attempts",
        "sample_count": sample_count,
        "verified_independent": verified,
        "assisted_or_partial": assisted,
        "self_checked": self_checked,
        "transfer_on_new_variant": transfer,
        "delayed_verified": delayed_verified,
        "pending": pending,
        "active_seconds": active_seconds,
        "due_objectives": sum(state.status != "new" and _utc(state.due_at) <= now
                              for state in states if state.status in ("scheduled", "relearning")),
        "quiz_assigned": quiz_answered,
        "quiz_correct": quiz_correct,
        "quiz_percent": round(100 * quiz_correct / quiz_answered, 1) if quiz_answered else None,
        "verified_percent": None if not sample_count else round(100 * verified / sample_count, 1),
    }
