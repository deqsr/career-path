"""First slice of the evidence-based learner model (issue #3).

Only independent attempts count: a real answer, without a hint or a revealed
reference, graded by a verifiable method. Self-checks and lesson completion are
ignored, and an objective without such attempts has no estimate.
"""

from datetime import UTC, timedelta

from sqlalchemy import and_, func, select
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


async def objective_mastery(session: AsyncSession, user_id: str) -> list[dict]:
    rows = (
        await session.execute(
            select(ReviewState.objective_id, RetentionAttempt.id, RetentionEvaluation.status,
                   RetentionEvaluation.method, RetentionEvaluation.revision,
                   RetentionAttempt.active_duration_seconds)
            .join(SessionStep, SessionStep.review_state_id == ReviewState.id)
            .join(RetentionAttempt, RetentionAttempt.step_id == SessionStep.id)
            .join(RetentionEvaluation, RetentionEvaluation.attempt_id == RetentionAttempt.id)
            .where(
                ReviewState.user_id == user_id,
                RetentionAttempt.user_id == user_id,
                RetentionAttempt.attempt_kind == "answer",
                RetentionAttempt.hinted.is_(False),
                RetentionAttempt.revealed_before_answer.is_(False),
                SessionStep.retry_of_step_id.is_(None),
            )
            .order_by(RetentionEvaluation.revision)
        )
    ).all()
    # Later revisions overwrite earlier ones for the same attempt.
    latest = {attempt_id: (objective, status, method, seconds)
              for objective, attempt_id, status, method, _, seconds in rows}
    totals: dict[str, list[int]] = {}
    for objective, status, method, seconds in latest.values():
        if method not in VERIFIABLE_METHODS or status not in GRADED_STATUSES:
            continue
        total = totals.setdefault(objective, [0, 0, 0])
        total[0] += 1
        total[1] += status == "correct"
        total[2] += seconds
    return [
        {"objective_id": objective, "attempts": n, "accuracy": round(correct / n, 3),
         "average_seconds": round(seconds / n)}
        for objective, (n, correct, seconds) in sorted(totals.items())
    ]


async def objective_evidence(session: AsyncSession, user_id: str) -> list[dict]:
    """Historical, attributable observations; does not alter the mastery estimator."""
    latest = (
        select(RetentionEvaluation.attempt_id, func.max(RetentionEvaluation.revision).label("revision"))
        .join(RetentionAttempt, RetentionEvaluation.attempt_id == RetentionAttempt.id)
        .where(RetentionAttempt.user_id == user_id)
        .group_by(RetentionEvaluation.attempt_id)
        .subquery()
    )
    rows = (await session.execute(
        select(LearningObjective, RetentionAttempt, RetentionEvaluation, SessionStep,
               ReviewSession.mode, ReviewItemVersion.practice_only)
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
            SessionStep.item_id == RetentionAttempt.item_id,
            SessionStep.item_version == RetentionAttempt.item_version,
        )
        .order_by(RetentionAttempt.submitted_at, RetentionAttempt.id)
    )).all()
    totals: dict[str, dict] = {}
    seen: set[tuple[str, str]] = set()
    last_verified = {}
    for objective, attempt, evaluation, step, mode, practice_only in rows:
        key = (objective.id, attempt.item_id)
        unseen = key not in seen
        seen.add(key)
        if (attempt.attempt_kind != "answer" or evaluation is None
                or attempt.evaluation_status in ("pending", "disputed")
                or evaluation.method not in VERIFIABLE_METHODS
                or evaluation.status not in GRADED_STATUSES):
            continue
        total = totals.setdefault(objective.id, {
            "objective_id": objective.id, "title": objective.title, "lesson_id": objective.lesson_id,
            "current_content_revision": objective.content_revision,
            "independent_attempts": 0, "independent_correct": 0, "independent_accuracy": None,
            "average_seconds": None, "independent_seconds": 0,
            "assisted_attempts": 0, "assisted_correct": 0,
            "transfer_correct": 0, "delayed_correct": 0,
        })
        if attempt.hinted or attempt.revealed_before_answer or step.retry_of_step_id is not None:
            total["assisted_attempts"] += 1
            total["assisted_correct"] += evaluation.status == "correct"
            continue
        total["independent_attempts"] += 1
        total["independent_seconds"] += attempt.active_duration_seconds
        total["independent_correct"] += evaluation.status == "correct"
        if evaluation.status != "correct":
            continue
        prior = last_verified.get(objective.id)
        submitted = attempt.submitted_at.replace(tzinfo=UTC) if attempt.submitted_at.tzinfo is None else attempt.submitted_at
        evaluated = evaluation.evaluated_at.replace(tzinfo=UTC) if evaluation.evaluated_at.tzinfo is None else evaluation.evaluated_at
        if prior is not None:
            prior_time, prior_item = prior
            if mode == "practice" and unseen and practice_only and prior_item != attempt.item_id and submitted >= prior_time:
                total["transfer_correct"] += 1
            if mode == "daily" and submitted - prior_time >= timedelta(hours=24):
                total["delayed_correct"] += 1
        last_verified[objective.id] = (evaluated, attempt.item_id)
    for total in totals.values():
        count = total["independent_attempts"]
        seconds = total.pop("independent_seconds")
        if count:
            total["independent_accuracy"] = round(total["independent_correct"] / count, 3)
            total["average_seconds"] = round(seconds / count)
    return [totals[key] for key in sorted(totals)]
