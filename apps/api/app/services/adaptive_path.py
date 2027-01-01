"""Explainable revision priorities, based on independent answers, not XP or clicks."""

from urllib.parse import quote

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    Lesson,
    ReviewState,
    RoadmapNode,
    UserLessonProgress,
)
from app.services.learner_model import objective_mastery


async def _ranked_steps(
    db: AsyncSession, user_id: str, limit: int, focus_module_id: str | None = None,
) -> tuple[str, list[dict]]:
    if not get_settings().retention_enabled:
        return "retention_disabled", []

    if focus_module_id is not None and await db.get(RoadmapNode, focus_module_id) is None:
        return "focus_unavailable", []

    evidence = {row["objective_id"]: row for row in await objective_mastery(db, user_id)}
    if focus_module_id is not None:
        # Use the actual authored lesson's module relation, never an ID prefix.
        focus_objectives = set(await db.scalars(
            select(LearningObjective.id).join(Lesson, Lesson.id == LearningObjective.lesson_id)
            .where(Lesson.node_id == focus_module_id, LearningObjective.owner_user_id.is_(None))
        ))
        evidence = {key: sample for key, sample in evidence.items() if key in focus_objectives}
        if not evidence:
            return "no_evidence_in_focus", []
    elif not evidence:
        return "no_evidence", []

    # Completion is an access prerequisite only, never a mastery signal.
    completed = set(await db.scalars(select(UserLessonProgress.lesson_id).where(
        UserLessonProgress.user_id == user_id, UserLessonProgress.is_completed.is_(True),
    )))
    rows = await db.scalars(select(LearningObjective).join(
        ReviewState, ReviewState.objective_id == LearningObjective.id,
    ).join(
        CatalogLessonPublication, CatalogLessonPublication.lesson_id == LearningObjective.lesson_id,
    ).where(
        LearningObjective.id.in_(evidence),
        LearningObjective.owner_user_id.is_(None),
        ReviewState.user_id == user_id,
        ReviewState.status != "suspended",
        ReviewState.active_content_revision == LearningObjective.content_revision,
        CatalogLessonPublication.editorial_status == "published",
    ))
    eligible = [o for o in rows if o.lesson_id in completed
                and set(o.prerequisite_lesson_ids) <= completed]
    if not eligible:
        return "no_eligible_evidence", []

    gaps = [o for o in eligible if evidence[o.id]["accuracy"] < 1]
    if not gaps:
        # A correct sample is not proof of mastery; don't invent a weak spot.
        return "no_observed_gap", []

    def rank(o: LearningObjective) -> tuple[float, int, str]:
        sample = evidence[o.id]
        n = sample["attempts"]
        # Neutral prior only affects ordering: one miss is less compelling than four.
        return ((1 + sample["accuracy"] * n) / (n + 2), -n, o.id)

    steps = []
    for goal in sorted(gaps, key=rank)[:limit]:
        sample = evidence[goal.id]
        steps.append({
            "objective_id": goal.id,
            "skill": goal.title,
            "lesson_id": goal.lesson_id,
            "independent_attempts": sample["attempts"],
            "independent_accuracy": sample["accuracy"],
            "action": {"kind": "revisit_lesson", "href": f"/lessons/{quote(goal.lesson_id, safe='')}"},
            "prompt": "Візьми приклад з уроку. Передбач результат, зміни одну умову "
                      "і перевір, чи пояснення все ще правильне.",
        })
    return "recommended", steps


async def recommend_next_step(db: AsyncSession, user_id: str) -> dict:
    status, steps = await _ranked_steps(db, user_id, 1)
    return {"status": status, "next_step": steps[0] if steps else None}


async def recommend_revision_sequence(
    db: AsyncSession, user_id: str, focus_module_id: str | None = None,
) -> dict:
    status, steps = await _ranked_steps(db, user_id, 3, focus_module_id)
    return {
        "status": status,
        "steps": [
            {
                **step,
                "position": position,
                "reason": "observed_imperfect_independent_accuracy",
            }
            for position, step in enumerate(steps, start=1)
        ],
        "ranking": "observed_accuracy_with_neutral_prior_and_sample_size",
        "evidence_scope": "historical_independent_answers",
        "changes_curriculum": False,
        "focus_module_id": focus_module_id,
    }
