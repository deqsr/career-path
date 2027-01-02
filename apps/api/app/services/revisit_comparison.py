"""Private paired observations on an unchanged authored review item."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import and_, func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.services.learner_model import GRADED_STATUSES, VERIFIABLE_METHODS

WINDOWS = ((7, 21), (21, None))


def _utc(value: datetime) -> datetime:
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


def compare_revisits(rows: list) -> dict:
    """Pair nonoverlapping independent attempts on the same immutable item version."""
    totals: dict[str, dict] = {}
    previous: dict[str, tuple] = {}
    for row in rows:
        objective = row.objective_id
        total = totals.setdefault(objective, {
            "objective_id": objective,
            "title": row.title,
            "lesson_id": row.lesson_id,
            "eligible_attempts": 0,
            "windows": [{
                "min_gap_days": lower,
                "max_gap_days_exclusive": upper,
                "pair_count": 0,
                "baseline_correct": 0,
                "revisit_correct": 0,
                "improved": 0,
                "unchanged": 0,
                "declined": 0,
            } for lower, upper in WINDOWS],
        })
        submitted = _utc(row.submitted_at)
        evaluated = _utc(row.evaluated_at) if row.evaluated_at is not None else submitted
        eligible = (
            bool(row.current_authored_item)
            and row.attempt_kind == "answer"
            and not row.hinted and not row.revealed
            and row.retry is None and row.mode in ("daily", "practice")
            and row.attempt_status in GRADED_STATUSES
            and row.status in GRADED_STATUSES
            and row.attempt_status == row.status
            and row.method in VERIFIABLE_METHODS
            and row.rubric_version == row.item_version
            and row.evaluated_at is not None and evaluated >= submitted
        )
        if eligible:
            total["eligible_attempts"] += 1
        prior = previous.get(objective)
        used = False
        if eligible and row.mode == "daily" and prior is not None:
            at, key, status, session_id = prior
            if key == (row.item_id, row.item_version) and session_id != row.session_id:
                gap = submitted - at
                for window, (lower, upper) in zip(total["windows"], WINDOWS, strict=True):
                    if gap < timedelta(days=lower) or (upper is not None and gap >= timedelta(days=upper)):
                        continue
                    window["pair_count"] += 1
                    window["baseline_correct"] += status == "correct"
                    window["revisit_correct"] += row.status == "correct"
                    ranks = {"incorrect": 0, "partial": 1, "correct": 2}
                    direction = ranks[row.status] - ranks[status]
                    outcome = "improved" if direction > 0 else "declined" if direction < 0 else "unchanged"
                    window[outcome] += 1
                    used = True
                    break
        # Every logged exposure interrupts the interval. A consumed revisit
        # cannot also be a baseline. Overlapping late revisions are not clean.
        exposure = max(submitted, evaluated)
        if prior is not None and prior[0] >= submitted:
            exposure = max(exposure, prior[0])
            eligible = False
        previous[objective] = (
            exposure,
            (row.item_id, row.item_version) if eligible and not used else None,
            row.status,
            row.session_id,
        )
    items = []
    for key in sorted(totals):
        total = totals[key]
        pair_count = 0
        for window in total["windows"]:
            count = window["pair_count"]
            pair_count += count
            for field in ("baseline", "revisit"):
                window[field + "_correct_percent"] = (
                    round(100 * window[field + "_correct"] / count, 1) if count else None
                )
        total["pair_count"] = pair_count
        total["status"] = "observed" if pair_count else "insufficient_comparable_revisits"
        items.append(total)
    return {
        "kind": "paired_authored_item_revisits",
        "status": "observed" if any(item["pair_count"] for item in items) else "insufficient_comparable_revisits",
        "objectives": items,
        "limitations": [
            "Pairs compare the same currently published item version, not an independent curriculum-wide test.",
            "Only nonoverlapping pairs with a daily revisit after a separate logged attempt qualify.",
            "Gaps start at recorded feedback; intervening logged attempts reset the interval.",
            "The 21+ day band has no upper bound; individual gaps may differ.",
            "Objective revision at each historical attempt is not recorded. Outside practice is unknown.",
            "Repeated items can be familiar; these observations are not causal effects, transfer, or mastery.",
        ],
    }


async def objective_revisit_comparison(db: AsyncSession, user_id: str) -> dict:
    # Rank before filtering: a superseded evaluation cannot become evidence.
    latest_revision = (
        select(RetentionEvaluation.attempt_id, func.max(RetentionEvaluation.revision).label("revision"))
        .join(RetentionAttempt, RetentionAttempt.id == RetentionEvaluation.attempt_id)
        .where(RetentionAttempt.user_id == user_id)
        .group_by(RetentionEvaluation.attempt_id)
        .subquery()
    )
    current_versions = (
        select(ReviewItemVersion.item_id, func.max(ReviewItemVersion.version).label("version"))
        .where(ReviewItemVersion.owner_user_id.is_(None), ReviewItemVersion.publication_status == "published")
        .group_by(ReviewItemVersion.item_id)
        .subquery()
    )
    # Select metadata only, including ineligible exposures to interrupt a gap.
    rows = (await db.execute(
        select(
            LearningObjective.id.label("objective_id"), LearningObjective.title, LearningObjective.lesson_id,
            RetentionAttempt.item_id, RetentionAttempt.item_version, RetentionAttempt.session_id,
            RetentionAttempt.submitted_at, RetentionAttempt.attempt_kind,
            RetentionAttempt.hinted, RetentionAttempt.revealed_before_answer.label("revealed"),
            RetentionAttempt.evaluation_status.label("attempt_status"),
            SessionStep.retry_of_step_id.label("retry"), ReviewSession.mode,
            RetentionEvaluation.status, RetentionEvaluation.method,
            RetentionEvaluation.rubric_version, RetentionEvaluation.evaluated_at,
            and_(
                ReviewItemVersion.id.is_not(None),
                current_versions.c.version == RetentionAttempt.item_version,
                CatalogLessonPublication.editorial_status == "published",
                ReviewState.active_content_revision == LearningObjective.content_revision,
                SessionStep.item_id == RetentionAttempt.item_id,
                SessionStep.item_version == RetentionAttempt.item_version,
            ).label("current_authored_item"),
        )
        .select_from(RetentionAttempt)
        .join(SessionStep, SessionStep.id == RetentionAttempt.step_id)
        .join(ReviewSession, ReviewSession.id == SessionStep.session_id)
        .join(ReviewState, ReviewState.id == SessionStep.review_state_id)
        .join(LearningObjective, LearningObjective.id == ReviewState.objective_id)
        .outerjoin(ReviewItemVersion, and_(
            ReviewItemVersion.item_id == RetentionAttempt.item_id,
            ReviewItemVersion.version == RetentionAttempt.item_version,
            ReviewItemVersion.objective_id == LearningObjective.id,
            ReviewItemVersion.owner_user_id.is_(None),
            ReviewItemVersion.source_type == "lesson",
            ReviewItemVersion.source_id == LearningObjective.lesson_id,
            ReviewItemVersion.publication_status == "published",
        ))
        .outerjoin(current_versions, current_versions.c.item_id == RetentionAttempt.item_id)
        .outerjoin(CatalogLessonPublication, CatalogLessonPublication.lesson_id == LearningObjective.lesson_id)
        .outerjoin(latest_revision, latest_revision.c.attempt_id == RetentionAttempt.id)
        .outerjoin(RetentionEvaluation, and_(
            RetentionEvaluation.attempt_id == latest_revision.c.attempt_id,
            RetentionEvaluation.revision == latest_revision.c.revision,
        ))
        .where(
            RetentionAttempt.user_id == user_id,
            ReviewSession.user_id == user_id,
            ReviewState.user_id == user_id,
            RetentionAttempt.session_id == ReviewSession.id,
            LearningObjective.owner_user_id.is_(None),
        )
        .order_by(RetentionAttempt.submitted_at, RetentionAttempt.id)
    )).all()
    return compare_revisits(rows)
