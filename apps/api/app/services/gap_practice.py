"""Preview practice for observed gaps using the existing authored-item planner."""

from datetime import UTC, datetime

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models import LearningObjective, ReviewItemVersion, ReviewState
from app.services.learner_model import objective_mastery
from app.services.review_session import _eligible_items


async def recommend_gap_practice(db: AsyncSession, user_id: str) -> dict:
    if not get_settings().retention_enabled:
        return {"status": "retention_disabled", "recommendations": []}

    samples = await objective_mastery(db, user_id)
    if not samples:
        return {"status": "no_evidence", "recommendations": []}
    gaps = {s["objective_id"]: s for s in samples if s["accuracy"] < 1}
    if not gaps:
        return {"status": "no_observed_gap", "recommendations": []}

    # Reuse the exact fresh-variant selector used by start_practice.
    candidates = await _eligible_items(db, user_id, datetime.now(UTC),
                                       require_fresh_variant=True, include_practice_only=True)
    objectives = {
        o.id: o for o in await db.scalars(
            select(LearningObjective).join(ReviewState, ReviewState.objective_id == LearningObjective.id)
            .where(LearningObjective.id.in_(gaps),
                   LearningObjective.owner_user_id.is_(None),
                   ReviewState.user_id == user_id,
                   ReviewState.active_content_revision == LearningObjective.content_revision)
        )
    }
    authored = set((await db.execute(select(ReviewItemVersion.item_id, ReviewItemVersion.version).where(
        ReviewItemVersion.objective_id.in_(objectives),
        ReviewItemVersion.owner_user_id.is_(None), ReviewItemVersion.source_type == "lesson",
        ReviewItemVersion.publication_status == "published",
    ))).all())
    ranked = [c for c in candidates if c.objective_id in objectives
              and (c.item_id, c.item_version) in authored]
    ranked.sort(key=lambda c: (
        (1 + gaps[c.objective_id]["accuracy"] * gaps[c.objective_id]["attempts"])
        / (2 + gaps[c.objective_id]["attempts"]),
        c.objective_id,
    ))
    recommendations = []
    for candidate in ranked[:3]:
        objective_id = candidate.objective_id
        sample = gaps[objective_id]
        recommendations.append({
            "objective_id": objective_id,
            "skill": objectives[objective_id].title,
            "item_id": candidate.item_id,
            "item_version": candidate.item_version,
            "kind": candidate.kind,
            "estimated_seconds": candidate.estimated_seconds,
            "independent_attempts": sample["attempts"],
            "independent_accuracy": sample["accuracy"],
            # The existing POST may resume an already active practice session.
            # Eligibility/variant availability is re-evaluated at start.
            "action": {
                "endpoint": "/api/v1/retention/sessions",
                "method": "POST",
                "may_resume_existing": True,
                "body": {"mode": "practice", "objective_id": objective_id, "limit": 1},
            },
        })
    return {
        "status": "recommended" if recommendations else "no_fresh_eligible_practice",
        "recommendations": recommendations,
    }
