"""One explainable next step, based on independent answers, not XP or clicks."""

from urllib.parse import quote

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    ReviewState,
    UserLessonProgress,
)
from app.services.learner_model import objective_mastery


async def recommend_next_step(db: AsyncSession, user_id: str) -> dict:
    if not get_settings().retention_enabled:
        return {"status": "retention_disabled", "next_step": None}

    evidence = {row["objective_id"]: row for row in await objective_mastery(db, user_id)}
    if not evidence:
        return {"status": "no_evidence", "next_step": None}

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
        return {"status": "no_eligible_evidence", "next_step": None}

    gaps = [o for o in eligible if evidence[o.id]["accuracy"] < 1]
    if not gaps:
        # A correct sample is not proof of mastery; don't invent a weak spot.
        return {"status": "no_observed_gap", "next_step": None}

    def rank(o: LearningObjective) -> tuple[float, int, str]:
        sample = evidence[o.id]
        n = sample["attempts"]
        # Neutral prior only affects ordering: one miss is less compelling than four.
        return ((1 + sample["accuracy"] * n) / (n + 2), -n, o.id)

    goal = min(gaps, key=rank)
    sample = evidence[goal.id]
    return {
        "status": "recommended",
        "next_step": {
            "objective_id": goal.id,
            "skill": goal.title,
            "lesson_id": goal.lesson_id,
            "independent_attempts": sample["attempts"],
            "independent_accuracy": sample["accuracy"],
            "action": {"kind": "revisit_lesson", "href": f"/lessons/{quote(goal.lesson_id, safe='')}"},
            "prompt": "Візьми приклад з уроку. Передбач результат, зміни одну умову "
                      "і перевір, чи пояснення все ще правильне.",
        },
    }
