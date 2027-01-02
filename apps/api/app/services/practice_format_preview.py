"""Authored practice-format choices. Format and time are not difficulty or mastery."""

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.db.models import LearningObjective, ReviewItemVersion, ReviewState
from app.services.learner_model import objective_mastery
from app.services.review_session import _eligible_items


async def practice_formats(db: AsyncSession, user_id: str) -> dict:
    # Same next-variant selector as objective-scoped practice launch.
    candidates = await _eligible_items(db, user_id, datetime.now(UTC),
                                       require_fresh_variant=True, include_practice_only=True)
    objectives = {
        goal.id: goal for goal in await db.scalars(
            select(LearningObjective).join(ReviewState, ReviewState.objective_id == LearningObjective.id)
            .where(LearningObjective.id.in_({c.objective_id for c in candidates}),
                   LearningObjective.owner_user_id.is_(None), ReviewState.user_id == user_id,
                   ReviewState.active_content_revision == LearningObjective.content_revision)
        )
    }
    authored = {
        (item.item_id, item.version): item for item in await db.scalars(
            select(ReviewItemVersion).where(
                ReviewItemVersion.objective_id.in_(objectives),
                ReviewItemVersion.owner_user_id.is_(None), ReviewItemVersion.source_type == "lesson",
                ReviewItemVersion.publication_status == "published",
            )
        )
    }
    samples = {row["objective_id"]: row for row in await objective_mastery(db, user_id)}
    groups: dict[str, list[dict]] = {}
    for candidate in candidates:
        goal = objectives.get(candidate.objective_id)
        item = authored.get((candidate.item_id, candidate.item_version))
        if goal is None or item is None:
            continue
        evidence = samples.get(goal.id)
        # Authored practice-only is an application-oriented variant flag,
        # NOT proof of first-ever exposure, successful transfer, or difficulty.
        group = f"{item.kind}:{'practice_only' if item.practice_only else 'regular'}"
        groups.setdefault(group, []).append({
            "objective_id": goal.id,
            "skill": goal.title,
            "item_id": item.item_id,
            "item_version": item.version,
            "estimated_seconds": item.estimated_seconds,
            "independent_attempts": evidence["attempts"] if evidence else 0,
            "independent_accuracy": evidence["accuracy"] if evidence else None,
            "action": {
                "endpoint": "/api/v1/retention/sessions",
                "method": "POST",
                "may_resume_existing": True,
                "body": {"mode": "practice", "objective_id": goal.id, "limit": 1},
            },
        })
    formats = []
    for key, choices in sorted(groups.items()):
        kind, category = key.split(":")
        choices.sort(key=lambda row: (row["estimated_seconds"], row["objective_id"]))
        formats.append({
            "kind": kind, "category": category,
            "available_objectives": len(choices), "choices": choices,
        })
    return {
        "status": "available" if formats else "no_fresh_eligible_practice",
        "formats": formats,
        "variant_rechecked_on_start": True,
        "difficulty_available": False,
    }
