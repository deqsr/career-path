"""First slice of the evidence-based learner model (issue #3).

Only independent attempts count: a real answer, without a hint or a revealed
reference, graded by a verifiable method. Self-checks and lesson completion are
ignored, and an objective without such attempts has no estimate.
"""

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import RetentionAttempt, RetentionEvaluation, ReviewState, SessionStep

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
