"""Observed delayed-recall windows for a private pilot, not a cohort study."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    RetentionAttempt,
    RetentionEvaluation,
    ReviewSession,
    ReviewState,
    SessionStep,
)

WINDOWS = ((7, 21), (21, None))
VERIFIED_METHODS = ("deterministic", "ai_rubric", "sandbox")
GRADED = ("correct", "partial", "incorrect")


def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


async def delayed_recall(db: AsyncSession, user_id: str) -> dict:
    ranks = (
        select(RetentionEvaluation.attempt_id, RetentionEvaluation.method, RetentionEvaluation.status,
               RetentionEvaluation.evaluated_at, RetentionEvaluation.rubric_version, func.row_number().over(
                   partition_by=RetentionEvaluation.attempt_id,
                   order_by=RetentionEvaluation.revision.desc()).label("rank"))
        .join(RetentionAttempt, RetentionAttempt.id == RetentionEvaluation.attempt_id)
        .where(RetentionAttempt.user_id == user_id).subquery()
    )
    latest = select(ranks).where(ranks.c.rank == 1).subquery()
    rows = (await db.execute(
        select(ReviewState.objective_id, RetentionAttempt.submitted_at, RetentionAttempt.attempt_kind,
               RetentionAttempt.hinted, RetentionAttempt.revealed_before_answer,
               RetentionAttempt.evaluation_status, SessionStep.retry_of_step_id, ReviewSession.mode,
               latest.c.method, latest.c.status, latest.c.evaluated_at, latest.c.rubric_version,
               RetentionAttempt.item_id, RetentionAttempt.item_version, SessionStep.item_id.label("step_item_id"),
               SessionStep.item_version.label("step_item_version"))
        .select_from(RetentionAttempt)
        .join(SessionStep, SessionStep.id == RetentionAttempt.step_id)
        .join(ReviewState, ReviewState.id == SessionStep.review_state_id)
        .join(ReviewSession, ReviewSession.id == SessionStep.session_id)
        .outerjoin(latest, latest.c.attempt_id == RetentionAttempt.id)
        .where(RetentionAttempt.user_id == user_id, ReviewState.user_id == user_id,
               ReviewSession.user_id == user_id, RetentionAttempt.session_id == ReviewSession.id)
        .order_by(RetentionAttempt.submitted_at, RetentionAttempt.id)
    )).all()
    # Every logged exposure breaks the preceding gap, even when it does not
    # provide valid evidence (hinted, retry, skip, pending, or other mode).
    prior: dict[str, tuple[datetime, bool]] = {}
    counts = {lower: {"correct": 0, "partial": 0, "incorrect": 0} for lower, _ in WINDOWS}
    now = datetime.now(UTC)
    for (objective, submitted, kind, hinted, revealed, attempt_status, retry, mode,
         method, status, evaluated, rubric, item_id, version, step_item_id, step_version) in rows:
        observed = _utc(submitted)
        eligible = (
            kind == "answer" and not hinted and not revealed and retry is None
            and mode in ("daily", "practice") and method in VERIFIED_METHODS
            and status in GRADED and attempt_status == status
            and rubric == version == step_version and item_id == step_item_id
            and evaluated is not None and observed <= _utc(evaluated) <= now
        )
        previous = prior.get(objective)
        if eligible and mode == "daily" and previous and previous[1]:
            gap = observed - previous[0]
            for lower, upper in WINDOWS:
                if gap >= timedelta(days=lower) and (upper is None or gap < timedelta(days=upper)):
                    counts[lower][status] += 1
                    break
        # Use recorded feedback time, not submission time, as the baseline.
        latest_exposure = max(observed, _utc(evaluated)) if evaluated is not None else observed
        if previous and previous[0] > latest_exposure:
            # A later revision of an older answer can overlap this attempt.
            # Do not treat an earlier timestamp as a clean new baseline.
            prior[objective] = (previous[0], False)
        else:
            prior[objective] = (latest_exposure, eligible and status == "correct")

    windows = []
    for lower, upper in WINDOWS:
        results = counts[lower]
        sample_count = sum(results.values())
        windows.append({
            "min_gap_days": lower,
            "max_gap_days_exclusive": upper,
            "sample_count": sample_count,
            **results,
            "correct_percent": round(100 * results["correct"] / sample_count, 1) if sample_count else None,
        })
    return {
        "kind": "observed_delayed_recall",
        "unit": "independent_daily_attempts_after_success",
        "windows": windows,
        "limitations": [
            "Gaps are measured from the previous logged feedback or exposure, not course completion.",
            "Intervening logged attempts reset the gap; outside practice and unsubmitted exposure are unknown.",
            "These are descriptive observations, not fixed-day pilot assignments or a mastery guarantee.",
        ],
    }
