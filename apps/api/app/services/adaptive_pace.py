"""Read-only session-budget suggestion, never a schedule or ability score."""

from statistics import median

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import RetentionAttempt, RetentionEvaluation, ReviewSession, SessionStep
from app.services.learner_model import GRADED_STATUSES, VERIFIABLE_METHODS
from app.services.review_session import retention_home

MIN_SAMPLES = 3
FEEDBACK_RESERVE_SECONDS = 120


async def independent_daily_times(db: AsyncSession, user_id: str) -> list[int]:
    latest = (
        select(RetentionEvaluation.attempt_id, func.max(RetentionEvaluation.revision).label("revision"))
        .join(RetentionAttempt, RetentionEvaluation.attempt_id == RetentionAttempt.id)
        .where(RetentionAttempt.user_id == user_id)
        .group_by(RetentionEvaluation.attempt_id)
        .subquery()
    )
    rows = await db.scalars(
        select(RetentionAttempt.active_duration_seconds)
        .join(SessionStep, SessionStep.id == RetentionAttempt.step_id)
        .join(ReviewSession, and_(ReviewSession.id == RetentionAttempt.session_id,
                                 ReviewSession.id == SessionStep.session_id))
        .join(latest, latest.c.attempt_id == RetentionAttempt.id)
        .join(RetentionEvaluation, and_(RetentionEvaluation.attempt_id == latest.c.attempt_id,
                                        RetentionEvaluation.revision == latest.c.revision))
        .where(
            RetentionAttempt.user_id == user_id, ReviewSession.user_id == user_id,
            ReviewSession.mode == "daily", RetentionAttempt.attempt_kind == "answer",
            RetentionAttempt.active_duration_seconds > 0,
            RetentionAttempt.hinted.is_(False), RetentionAttempt.revealed_before_answer.is_(False),
            SessionStep.retry_of_step_id.is_(None),
            RetentionAttempt.evaluation_status.not_in(("pending", "disputed")),
            RetentionEvaluation.method.in_(VERIFIABLE_METHODS),
            RetentionEvaluation.status.in_(GRADED_STATUSES),
        )
        .order_by(RetentionAttempt.submitted_at.desc(), RetentionAttempt.id.desc())
        .limit(30)
    )
    return list(rows)


def budget_from_observations(home: dict, times: list[int]) -> dict:
    due = home["due_count"]
    new = home["new_count"]
    observed = round(median(times)) if len(times) >= MIN_SAMPLES else None
    load = FEEDBACK_RESERVE_SECONDS + due * observed if due and observed is not None else None
    if home["active_session_id"]:
        status, budget = "active_session", None
    elif not due and not new:
        status, budget = "nothing_due_or_new", None
    elif not due:
        status, budget = "new_material", 600
    elif observed is None:
        status, budget = "insufficient_evidence", 600
    else:
        status, budget = "observed_pace", 900 if load > 600 else 600
    return {
        "status": status,
        "recommended_budget_seconds": budget,
        "allowed_budget_seconds": [600, 900],
        "due_count": due,
        "new_count": new,
        "sample_count": len(times),
        "minimum_samples": MIN_SAMPLES,
        "median_independent_seconds": observed,
        "estimated_due_workload_seconds": load,
        "estimate_excludes_new_items": True,
        "active_session_id": home["active_session_id"],
    }


async def recommend_budget(db: AsyncSession, user_id: str) -> dict:
    # Both sources are read-only; no enrollment, planning, or grading.
    home = await retention_home(db, user_id)
    times = await independent_daily_times(db, user_id)
    return budget_from_observations(home, times)
