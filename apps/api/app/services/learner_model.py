"""First slice of the evidence-based learner model (issue #3).

Only independent attempts count: a real answer, without a hint or a revealed
reference, graded by a verifiable method. Self-checks and lesson completion are
ignored, and an objective without such attempts has no estimate.
"""

from datetime import UTC, timedelta

from sqlalchemy import and_, case, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
)

VERIFIABLE_METHODS = ("deterministic", "ai_rubric", "sandbox")
GRADED_STATUSES = ("correct", "partial", "incorrect")


def _latest_evaluation_revision(user_id: str):
    return (
        select(RetentionEvaluation.attempt_id, func.max(RetentionEvaluation.revision).label("revision"))
        .join(RetentionAttempt, RetentionEvaluation.attempt_id == RetentionAttempt.id)
        .where(RetentionAttempt.user_id == user_id)
        .group_by(RetentionEvaluation.attempt_id)
        .subquery()
    )


async def objective_mastery(session: AsyncSession, user_id: str) -> list[dict]:
    """Aggregate verified latest revisions in SQL, returning one row per objective."""
    latest = _latest_evaluation_revision(user_id)
    rows = (await session.execute(
        select(
            ReviewState.objective_id,
            func.count(RetentionAttempt.id),
            func.sum(case((RetentionEvaluation.status == "correct", 1), else_=0)),
            func.sum(RetentionAttempt.active_duration_seconds),
        )
        .select_from(RetentionAttempt)
        .join(SessionStep, SessionStep.id == RetentionAttempt.step_id)
        .join(ReviewState, ReviewState.id == SessionStep.review_state_id)
        .join(ReviewSession, ReviewSession.id == SessionStep.session_id)
        .join(latest, latest.c.attempt_id == RetentionAttempt.id)
        .join(RetentionEvaluation, and_(
            RetentionEvaluation.attempt_id == latest.c.attempt_id,
            RetentionEvaluation.revision == latest.c.revision,
        ))
        .where(
            ReviewState.user_id == user_id,
            RetentionAttempt.user_id == user_id,
            ReviewSession.user_id == user_id,
            RetentionAttempt.session_id == ReviewSession.id,
            SessionStep.item_id == RetentionAttempt.item_id,
            SessionStep.item_version == RetentionAttempt.item_version,
            RetentionEvaluation.rubric_version == RetentionAttempt.item_version,
            RetentionAttempt.attempt_kind == "answer",
            RetentionAttempt.hinted.is_(False),
            RetentionAttempt.revealed_before_answer.is_(False),
            SessionStep.retry_of_step_id.is_(None),
            RetentionEvaluation.method.in_(VERIFIABLE_METHODS),
            RetentionEvaluation.status.in_(GRADED_STATUSES),
            RetentionAttempt.evaluation_status == RetentionEvaluation.status,
        )
        .group_by(ReviewState.objective_id)
        .order_by(ReviewState.objective_id)
    )).all()
    return [
        {"objective_id": objective, "attempts": n, "accuracy": round(correct / n, 3),
         "average_seconds": round(seconds / n)}
        for objective, n, correct, seconds in rows
    ]


async def objective_evidence(session: AsyncSession, user_id: str) -> list[dict]:
    """Historical, attributable observations; does not alter the mastery estimator."""
    latest = _latest_evaluation_revision(user_id)
    rows = (await session.execute(
        select(
            LearningObjective.id.label("objective_id"), LearningObjective.title,
            LearningObjective.lesson_id, LearningObjective.content_revision,
            RetentionAttempt.item_id, RetentionAttempt.item_version,
            RetentionAttempt.attempt_kind, RetentionAttempt.evaluation_status,
            RetentionAttempt.hinted, RetentionAttempt.revealed_before_answer,
            RetentionAttempt.active_duration_seconds, RetentionAttempt.submitted_at,
            RetentionEvaluation.method, RetentionEvaluation.status,
            RetentionEvaluation.rubric_version, RetentionEvaluation.evaluated_at,
            SessionStep.retry_of_step_id, ReviewSession.mode, ReviewItemVersion.practice_only,
        )
        .select_from(LearningObjective)
        .join(ReviewState, ReviewState.objective_id == LearningObjective.id)
        .join(SessionStep, SessionStep.review_state_id == ReviewState.id)
        .join(ReviewSession, ReviewSession.id == SessionStep.session_id)
        .join(RetentionAttempt, and_(RetentionAttempt.step_id == SessionStep.id,
                                     RetentionAttempt.session_id == ReviewSession.id))
        .join(ReviewItemVersion, and_(ReviewItemVersion.item_id == RetentionAttempt.item_id,
                                     ReviewItemVersion.version == RetentionAttempt.item_version,
                                     ReviewItemVersion.objective_id == LearningObjective.id))
        .outerjoin(latest, latest.c.attempt_id == RetentionAttempt.id)
        .outerjoin(RetentionEvaluation, and_(RetentionEvaluation.attempt_id == latest.c.attempt_id,
                                             RetentionEvaluation.revision == latest.c.revision))
        .where(
            LearningObjective.owner_user_id.is_(None),
            ReviewState.user_id == user_id, ReviewSession.user_id == user_id,
            RetentionAttempt.user_id == user_id, ReviewSession.mode.in_(("daily", "practice")),
            ReviewItemVersion.owner_user_id.is_(None), ReviewItemVersion.source_type == "lesson",
            ReviewItemVersion.source_id == LearningObjective.lesson_id,
            SessionStep.item_id == RetentionAttempt.item_id,
            SessionStep.item_version == RetentionAttempt.item_version,
        )
        .order_by(RetentionAttempt.submitted_at, RetentionAttempt.id)
    )).all()
    totals: dict[str, dict] = {}
    seen: set[tuple[str, str]] = set()
    last_verified = {}
    for row in rows:
        key = (row.objective_id, row.item_id)
        unseen = key not in seen
        seen.add(key)
        if (row.attempt_kind != "answer"
                or row.method not in VERIFIABLE_METHODS
                or row.status not in GRADED_STATUSES
                or row.evaluation_status != row.status
                or row.rubric_version != row.item_version
                or row.evaluated_at is None):
            continue
        total = totals.setdefault(row.objective_id, {
            "objective_id": row.objective_id, "title": row.title, "lesson_id": row.lesson_id,
            "current_content_revision": row.content_revision,
            "independent_attempts": 0, "independent_correct": 0, "independent_accuracy": None,
            "average_seconds": None, "independent_seconds": 0,
            "assisted_attempts": 0, "assisted_correct": 0,
            "transfer_correct": 0, "delayed_correct": 0,
        })
        if row.hinted or row.revealed_before_answer or row.retry_of_step_id is not None:
            total["assisted_attempts"] += 1
            total["assisted_correct"] += row.status == "correct"
            continue
        total["independent_attempts"] += 1
        total["independent_seconds"] += row.active_duration_seconds
        total["independent_correct"] += row.status == "correct"
        if row.status != "correct":
            continue
        prior = last_verified.get(row.objective_id)
        submitted = row.submitted_at.replace(tzinfo=UTC) if row.submitted_at.tzinfo is None else row.submitted_at
        evaluated = row.evaluated_at.replace(tzinfo=UTC) if row.evaluated_at.tzinfo is None else row.evaluated_at
        if prior is not None:
            prior_time, prior_item = prior
            if row.mode == "practice" and unseen and row.practice_only and prior_item != row.item_id and submitted >= prior_time:
                total["transfer_correct"] += 1
            if row.mode == "daily" and submitted - prior_time >= timedelta(hours=24):
                total["delayed_correct"] += 1
        last_verified[row.objective_id] = (evaluated, row.item_id)
    for total in totals.values():
        count = total["independent_attempts"]
        seconds = total.pop("independent_seconds")
        if count:
            total["independent_accuracy"] = round(total["independent_correct"] / count, 3)
            total["average_seconds"] = round(seconds / count)
    return [totals[key] for key in sorted(totals)]
