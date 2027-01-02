"""Private, descriptive review priorities from bounded authored criterion evidence."""

import re
from collections.abc import Iterable, Mapping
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

MAX_ATTEMPTS = 50
MAX_PRIORITIES = 5
CRITERION_STATUSES = {"met", "partial", "missed"}


def _unique_results(value: object, field: str) -> dict[str, dict]:
    """Reject ambiguous or malformed criterion identifiers rather than guessing."""
    if not isinstance(value, list):
        return {}
    result = {}
    duplicate = set()
    for item in value:
        if not isinstance(item, dict):
            continue
        identifier = item.get("criterion_id")
        if not isinstance(identifier, str) or not re.fullmatch(r"[\w.-]{1,64}", identifier):
            continue
        if identifier in result or identifier in duplicate:
            duplicate.add(identifier)
            result.pop(identifier, None)
            continue
        result[identifier] = item
    return {key: item for key, item in result.items() if field in item}


def build_priorities(rows: Iterable[Mapping]) -> dict:
    """Rows are recent eligible attempts, newest first; never infer mastery."""
    grouped = {}
    count = 0
    for row in rows:
        count += 1
        authored = _unique_results(row["rubric"], "description")
        results = _unique_results(row["criteria_results"], "status")
        for identifier, result in results.items():
            status = result["status"]
            criterion = authored.get(identifier)
            if not isinstance(status, str) or status not in CRITERION_STATUSES or criterion is None:
                continue
            description = criterion["description"]
            if not isinstance(description, str) or not description.strip():
                continue
            key = (row["objective_id"], row["item_id"], row["item_version"], identifier)
            entry = grouped.setdefault(key, {
                "objective_id": row["objective_id"],
                "objective_title": row["title"],
                "lesson_id": row["lesson_id"],
                "item_id": row["item_id"],
                "item_version": row["item_version"],
                "criterion_id": identifier,
                "criterion_description": description,
                "latest_status": status,
                "latest_attempt_id": row["attempt_id"],
                "latest_submitted_at": row["submitted_at"].isoformat(),
                "observations": 0,
                "missed": 0,
                "partial": 0,
                "met": 0,
            })
            entry["observations"] += 1
            entry[status] += 1

    # Latest observed criterion met => no active recommendation for that exact
    # item/version. This is not proof that the learner has mastered the topic.
    priorities = [entry for entry in grouped.values() if entry["latest_status"] != "met"]
    priorities.sort(key=lambda entry: (
        -(entry["missed"] + entry["partial"]),
        entry["latest_status"] != "missed",
        entry["objective_id"], entry["item_id"], entry["criterion_id"],
    ))
    for entry in priorities[:MAX_PRIORITIES]:
        entry["checklist"] = ["revisit_criterion", "predict_new_case", "verify_prediction"]
    return {
        "status": "recommended" if priorities else (
            "no_observed_unmet_criteria" if grouped else "no_evidence"
        ),
        "sample_attempts": count,
        "observed_criteria": len(grouped),
        "priority_count": len(priorities),
        "priorities": priorities[:MAX_PRIORITIES],
        "limits": {
            "max_attempts": MAX_ATTEMPTS,
            "max_priorities": MAX_PRIORITIES,
            "scope": "latest_verified_independent_authored_current_item_version",
        },
        "limitations": [
            "Only recorded criterion outcomes are counted; missing outcomes are not failures.",
            "An unmet observation is a review suggestion, not a mastery or ability estimate.",
            "The bounded sample does not represent unrecorded practice or all future tasks.",
        ],
    }


async def review_priorities(
    db: AsyncSession, user_id: str, objective_id: str | None = None,
) -> dict:
    # Rank all evaluation revisions before accepting their method/verdict.
    latest = (
        select(RetentionEvaluation.attempt_id,
               func.max(RetentionEvaluation.revision).label("revision"))
        .join(RetentionAttempt, RetentionAttempt.id == RetentionEvaluation.attempt_id)
        .where(RetentionAttempt.user_id == user_id)
        .group_by(RetentionEvaluation.attempt_id)
        .subquery()
    )
    published = (
        select(ReviewItemVersion.item_id, func.max(ReviewItemVersion.version).label("version"))
        .where(ReviewItemVersion.publication_status == "published",
               ReviewItemVersion.owner_user_id.is_(None),
               ReviewItemVersion.source_type == "lesson")
        .group_by(ReviewItemVersion.item_id)
        .subquery()
    )
    statement = (
        select(LearningObjective.id.label("objective_id"), LearningObjective.title,
               LearningObjective.lesson_id, RetentionAttempt.id.label("attempt_id"),
               RetentionAttempt.submitted_at, RetentionAttempt.item_id,
               RetentionAttempt.item_version, ReviewItemVersion.rubric,
               RetentionEvaluation.criteria_results)
        .select_from(RetentionAttempt)
        .join(SessionStep, SessionStep.id == RetentionAttempt.step_id)
        .join(ReviewSession, ReviewSession.id == SessionStep.session_id)
        .join(ReviewState, ReviewState.id == SessionStep.review_state_id)
        .join(LearningObjective, LearningObjective.id == ReviewState.objective_id)
        .join(CatalogLessonPublication,
              CatalogLessonPublication.lesson_id == LearningObjective.lesson_id)
        .join(ReviewItemVersion, and_(
            ReviewItemVersion.item_id == RetentionAttempt.item_id,
            ReviewItemVersion.version == RetentionAttempt.item_version,
            ReviewItemVersion.objective_id == LearningObjective.id,
        ))
        .join(published, and_(published.c.item_id == ReviewItemVersion.item_id,
                             published.c.version == ReviewItemVersion.version))
        .join(latest, latest.c.attempt_id == RetentionAttempt.id)
        .join(RetentionEvaluation, and_(
            RetentionEvaluation.attempt_id == latest.c.attempt_id,
            RetentionEvaluation.revision == latest.c.revision,
        ))
        .where(
            RetentionAttempt.user_id == user_id, ReviewState.user_id == user_id,
            ReviewSession.user_id == user_id, RetentionAttempt.session_id == ReviewSession.id,
            ReviewSession.mode.in_(("daily", "practice")),
            LearningObjective.owner_user_id.is_(None),
            ReviewState.active_content_revision == LearningObjective.content_revision,
            CatalogLessonPublication.editorial_status == "published",
            ReviewItemVersion.owner_user_id.is_(None),
            ReviewItemVersion.source_type == "lesson",
            ReviewItemVersion.source_id == LearningObjective.lesson_id,
            ReviewItemVersion.publication_status == "published",
            SessionStep.item_id == RetentionAttempt.item_id,
            SessionStep.item_version == RetentionAttempt.item_version,
            RetentionAttempt.attempt_kind == "answer",
            RetentionAttempt.hinted.is_(False),
            RetentionAttempt.revealed_before_answer.is_(False),
            SessionStep.retry_of_step_id.is_(None),
            RetentionAttempt.evaluation_status == RetentionEvaluation.status,
            RetentionEvaluation.method.in_(VERIFIABLE_METHODS),
            RetentionEvaluation.status.in_(GRADED_STATUSES),
            RetentionEvaluation.rubric_version == ReviewItemVersion.version,
            RetentionEvaluation.evaluated_at >= RetentionAttempt.submitted_at,
            RetentionEvaluation.evaluated_at <= datetime.now(UTC),
        )
    )
    if objective_id is not None:
        statement = statement.where(LearningObjective.id == objective_id)
    rows = (await db.execute(statement.order_by(
        RetentionAttempt.submitted_at.desc(), RetentionAttempt.id.desc(),
    ).limit(MAX_ATTEMPTS))).mappings()
    return build_priorities(rows)
