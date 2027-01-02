"""Coverage planning from current authored evidence, never a mastery estimate."""

from datetime import UTC, datetime, timedelta

from sqlalchemy import and_, func, select, tuple_
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import (
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
    UserLessonProgress,
)
from app.services.learner_model import GRADED_STATUSES, VERIFIABLE_METHODS
from app.services.review_catalog import is_current_published_item
from app.services.review_session import _eligible_items

PREVIEW_LIMIT = 5


async def objective_coverage(db: AsyncSession, user_id: str, now: datetime | None = None) -> dict:
    now = now or datetime.now(UTC)
    candidates = await _eligible_items(db, user_id, now, include_practice_only=True)
    eligible = {}
    if candidates:
        # Reuse the actual planner's eligibility and chosen variant. Narrow
        # the result to current, enrolled, authored objectives.
        metadata = (await db.execute(
            select(LearningObjective.id, LearningObjective.title, LearningObjective.lesson_id,
                   ReviewItemVersion.item_id, ReviewItemVersion.version)
            .join(ReviewState, ReviewState.objective_id == LearningObjective.id)
            .join(ReviewItemVersion, ReviewItemVersion.objective_id == LearningObjective.id)
            .join(UserLessonProgress, and_(UserLessonProgress.lesson_id == LearningObjective.lesson_id,
                                           UserLessonProgress.user_id == user_id))
            .where(ReviewState.user_id == user_id,
                   ReviewState.active_content_revision == LearningObjective.content_revision,
                   UserLessonProgress.is_completed.is_(True),
                   LearningObjective.owner_user_id.is_(None),
                   ReviewItemVersion.owner_user_id.is_(None),
                   ReviewItemVersion.source_type == "lesson",
                   ReviewItemVersion.source_id == LearningObjective.lesson_id,
                   is_current_published_item(),
                   tuple_(ReviewItemVersion.item_id, ReviewItemVersion.version).in_(
                       [(c.item_id, c.item_version) for c in candidates]))
        )).all()
        eligible = {row.id: row for row in metadata}

    observed = set()
    recent = set()
    if eligible:
        latest = (
            select(RetentionEvaluation.attempt_id, func.max(RetentionEvaluation.revision).label("revision"))
            .join(RetentionAttempt, RetentionAttempt.id == RetentionEvaluation.attempt_id)
            .where(RetentionAttempt.user_id == user_id)
            .group_by(RetentionEvaluation.attempt_id)
            .subquery()
        )
        observed = set((await db.scalars(
            select(LearningObjective.id).distinct()
            .select_from(RetentionAttempt)
            .join(SessionStep, SessionStep.id == RetentionAttempt.step_id)
            .join(ReviewState, ReviewState.id == SessionStep.review_state_id)
            .join(ReviewSession, ReviewSession.id == SessionStep.session_id)
            .join(LearningObjective, LearningObjective.id == ReviewState.objective_id)
            .join(ReviewItemVersion, and_(ReviewItemVersion.item_id == RetentionAttempt.item_id,
                                          ReviewItemVersion.version == RetentionAttempt.item_version,
                                          ReviewItemVersion.objective_id == LearningObjective.id))
            .join(latest, latest.c.attempt_id == RetentionAttempt.id)
            .join(RetentionEvaluation, and_(RetentionEvaluation.attempt_id == latest.c.attempt_id,
                                           RetentionEvaluation.revision == latest.c.revision))
            .where(
                LearningObjective.id.in_(eligible),
                RetentionAttempt.user_id == user_id, ReviewState.user_id == user_id,
                ReviewSession.user_id == user_id, RetentionAttempt.session_id == ReviewSession.id,
                ReviewState.active_content_revision == LearningObjective.content_revision,
                ReviewSession.mode.in_(("daily", "practice")),
                ReviewItemVersion.owner_user_id.is_(None), ReviewItemVersion.source_type == "lesson",
                ReviewItemVersion.source_id == LearningObjective.lesson_id,
                is_current_published_item(),
                SessionStep.item_id == RetentionAttempt.item_id,
                SessionStep.item_version == RetentionAttempt.item_version,
                RetentionAttempt.attempt_kind == "answer", RetentionAttempt.hinted.is_(False),
                RetentionAttempt.revealed_before_answer.is_(False), SessionStep.retry_of_step_id.is_(None),
                RetentionEvaluation.method.in_(VERIFIABLE_METHODS),
                RetentionEvaluation.status.in_(GRADED_STATUSES),
                RetentionAttempt.evaluation_status == RetentionEvaluation.status,
                RetentionEvaluation.rubric_version == ReviewItemVersion.version,
                RetentionEvaluation.evaluated_at >= RetentionAttempt.submitted_at,
                RetentionEvaluation.evaluated_at <= now,
            )
        )).all())
        # The planner prefers a fresh item, but when none exists it returns
        # a repeat. Do not promise fresh practice for that fallback.
        recent = set((await db.scalars(
            select(RetentionAttempt.item_id).distinct().where(
                RetentionAttempt.user_id == user_id,
                RetentionAttempt.item_id.in_([row.item_id for row in eligible.values()]),
                RetentionAttempt.submitted_at >= now - timedelta(days=7),
            )
        )).all())
    unobserved = set(eligible) - observed
    fresh = [candidate for candidate in candidates if candidate.objective_id in unobserved
             and candidate.item_id not in recent]
    fresh.sort(key=lambda candidate: (candidate.estimated_seconds, candidate.objective_id))
    return {
        "kind": "current_authored_objective_coverage",
        "eligible_objectives": len(eligible),
        "with_independent_observation": len(observed),
        "without_independent_observation": len(unobserved),
        "without_observation_with_fresh_variant": len(fresh),
        "preview_limit": PREVIEW_LIMIT,
        "suggestions": [{
            "objective_id": candidate.objective_id,
            "title": eligible[candidate.objective_id].title,
            "lesson_id": eligible[candidate.objective_id].lesson_id,
            "estimated_seconds": candidate.estimated_seconds,
            "kind": candidate.kind,
        } for candidate in fresh[:PREVIEW_LIMIT]],
        "scope": "enrolled_eligible_current_authored_objectives",
        "status": "available" if eligible else "no_eligible_objectives",
    }
