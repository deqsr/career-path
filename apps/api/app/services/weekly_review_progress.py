"""Private planning observations, not mastery or an awarded goal."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import and_, case, func, select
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


async def weekly_review_progress(
    db: AsyncSession, user_id: str, now: datetime | None = None,
) -> dict:
    now = now or datetime.now(UTC)
    now = now.replace(tzinfo=UTC) if now.tzinfo is None else now.astimezone(UTC)
    start = (now - timedelta(days=now.weekday())).replace(hour=0, minute=0, second=0, microsecond=0)
    days = [start + timedelta(days=index) for index in range(7)]
    latest = (
        select(RetentionEvaluation.attempt_id, func.max(RetentionEvaluation.revision).label("revision"))
        .join(RetentionAttempt, RetentionAttempt.id == RetentionEvaluation.attempt_id)
        .where(RetentionAttempt.user_id == user_id, RetentionAttempt.submitted_at >= start,
               RetentionAttempt.submitted_at <= now)
        .group_by(RetentionEvaluation.attempt_id)
        .subquery()
    )
    published = (
        select(ReviewItemVersion.item_id, func.max(ReviewItemVersion.version).label("version"))
        .where(ReviewItemVersion.publication_status == "published", ReviewItemVersion.owner_user_id.is_(None),
               ReviewItemVersion.source_type == "lesson")
        .group_by(ReviewItemVersion.item_id)
        .subquery()
    )
    # Portable conditional counts avoid server/session-timezone date truncation.
    columns = []
    for day in days:
        on_day = and_(RetentionAttempt.submitted_at >= day,
                      RetentionAttempt.submitted_at < day + timedelta(days=1))
        columns.extend([
            func.count(case((on_day, RetentionAttempt.id))),
            func.count(case((and_(on_day, RetentionEvaluation.status == "correct"), RetentionAttempt.id))),
        ])
    values = (await db.execute(
        select(*columns)
        .select_from(RetentionAttempt)
        .join(SessionStep, SessionStep.id == RetentionAttempt.step_id)
        .join(ReviewSession, ReviewSession.id == SessionStep.session_id)
        .join(ReviewState, ReviewState.id == SessionStep.review_state_id)
        .join(LearningObjective, LearningObjective.id == ReviewState.objective_id)
        .join(CatalogLessonPublication, CatalogLessonPublication.lesson_id == LearningObjective.lesson_id)
        .join(ReviewItemVersion, and_(
            ReviewItemVersion.item_id == RetentionAttempt.item_id,
            ReviewItemVersion.version == RetentionAttempt.item_version,
            ReviewItemVersion.objective_id == LearningObjective.id,
        ))
        .join(published, and_(published.c.item_id == ReviewItemVersion.item_id,
                             published.c.version == ReviewItemVersion.version))
        .join(latest, latest.c.attempt_id == RetentionAttempt.id)
        .join(RetentionEvaluation, and_(RetentionEvaluation.attempt_id == latest.c.attempt_id,
                                       RetentionEvaluation.revision == latest.c.revision))
        .where(
            RetentionAttempt.user_id == user_id, ReviewState.user_id == user_id,
            ReviewSession.user_id == user_id, RetentionAttempt.session_id == ReviewSession.id,
            ReviewSession.mode.in_(("daily", "practice")),
            LearningObjective.owner_user_id.is_(None),
            ReviewState.active_content_revision == LearningObjective.content_revision,
            CatalogLessonPublication.editorial_status == "published",
            ReviewItemVersion.owner_user_id.is_(None), ReviewItemVersion.source_type == "lesson",
            ReviewItemVersion.source_id == LearningObjective.lesson_id,
            ReviewItemVersion.publication_status == "published",
            SessionStep.item_id == RetentionAttempt.item_id,
            SessionStep.item_version == RetentionAttempt.item_version,
            RetentionAttempt.attempt_kind == "answer",
            RetentionAttempt.hinted.is_(False), RetentionAttempt.revealed_before_answer.is_(False),
            SessionStep.retry_of_step_id.is_(None),
            RetentionEvaluation.method.in_(VERIFIABLE_METHODS),
            RetentionEvaluation.status.in_(GRADED_STATUSES),
            RetentionAttempt.evaluation_status == RetentionEvaluation.status,
            RetentionEvaluation.rubric_version == ReviewItemVersion.version,
            RetentionEvaluation.evaluated_at >= RetentionAttempt.submitted_at,
            RetentionEvaluation.evaluated_at <= now,
        )
    )).one()
    daily = [{"date": day.date().isoformat(), "independent_attempts": values[index * 2],
              "independent_correct": values[index * 2 + 1]}
             for index, day in enumerate(days)]
    return {
        "kind": "weekly_verified_review_observations",
        "unit": "attempts",
        "timezone": "UTC",
        "week_start": start.date().isoformat(),
        "week_end_exclusive": (start + timedelta(days=7)).date().isoformat(),
        "as_of": now.isoformat(),
        "independent_attempts": sum(day["independent_attempts"] for day in daily),
        "independent_correct": sum(day["independent_correct"] for day in daily),
        "days": daily,
    }
