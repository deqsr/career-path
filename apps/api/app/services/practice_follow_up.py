"""Optional lesson follow-ups from a completed practice session, not mastery."""

from datetime import UTC, datetime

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
from app.services.review_catalog import is_current_published_item

FOLLOW_UP_LIMIT = 3


async def practice_follow_up_objectives(db: AsyncSession, user_id: str, session_id: str) -> list[dict]:
    latest = (
        select(RetentionEvaluation.attempt_id, func.max(RetentionEvaluation.revision).label("revision"))
        .join(RetentionAttempt, RetentionAttempt.id == RetentionEvaluation.attempt_id)
        .where(RetentionAttempt.user_id == user_id, RetentionAttempt.session_id == session_id)
        .group_by(RetentionEvaluation.attempt_id)
        .subquery()
    )
    # Rank consistent verified observations for each authored objective; a
    # later valid correct answer supersedes an earlier miss in this session.
    observations = (
        select(
            LearningObjective.id.label("objective_id"),
            LearningObjective.title,
            LearningObjective.lesson_id,
            RetentionEvaluation.status.label("observed_status"),
            RetentionAttempt.submitted_at,
            func.row_number().over(
                partition_by=LearningObjective.id,
                order_by=(RetentionAttempt.submitted_at.desc(), RetentionAttempt.id.desc()),
            ).label("rank"),
        )
        .select_from(RetentionAttempt)
        .join(SessionStep, SessionStep.id == RetentionAttempt.step_id)
        .join(ReviewSession, ReviewSession.id == SessionStep.session_id)
        .join(ReviewState, ReviewState.id == SessionStep.review_state_id)
        .join(LearningObjective, LearningObjective.id == ReviewState.objective_id)
        .join(CatalogLessonPublication, CatalogLessonPublication.lesson_id == LearningObjective.lesson_id)
        .join(ReviewItemVersion, and_(ReviewItemVersion.item_id == RetentionAttempt.item_id,
                                      ReviewItemVersion.version == RetentionAttempt.item_version,
                                      ReviewItemVersion.objective_id == LearningObjective.id))
        .join(latest, latest.c.attempt_id == RetentionAttempt.id)
        .join(RetentionEvaluation, and_(RetentionEvaluation.attempt_id == latest.c.attempt_id,
                                       RetentionEvaluation.revision == latest.c.revision))
        .where(
            RetentionAttempt.user_id == user_id, ReviewState.user_id == user_id,
            ReviewSession.user_id == user_id, RetentionAttempt.session_id == session_id,
            ReviewSession.id == session_id, ReviewSession.mode == "practice",
            ReviewSession.status == "completed",
            LearningObjective.owner_user_id.is_(None),
            ReviewState.active_content_revision == LearningObjective.content_revision,
            CatalogLessonPublication.editorial_status == "published",
            ReviewItemVersion.owner_user_id.is_(None), ReviewItemVersion.source_type == "lesson",
            ReviewItemVersion.source_id == LearningObjective.lesson_id,
            is_current_published_item(),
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
            RetentionEvaluation.evaluated_at <= datetime.now(UTC),
        )
        .subquery()
    )
    rows = (await db.execute(
        select(observations.c.objective_id, observations.c.title, observations.c.lesson_id,
               observations.c.observed_status)
        .where(observations.c.rank == 1, observations.c.observed_status.in_(("partial", "incorrect")))
        .order_by(observations.c.submitted_at.desc(), observations.c.objective_id)
        .limit(FOLLOW_UP_LIMIT)
    )).mappings()
    return [dict(row) for row in rows]
