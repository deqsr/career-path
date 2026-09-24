from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.db.models import LearningTask, Lesson, LessonStep, UserActivity

router = APIRouter(tags=["lessons"])


@router.get("/lessons/{lesson_id}")
async def get_lesson(
    lesson_id: str, user_id: str = UserId, session: AsyncSession = DBSession
) -> dict:
    lesson = await session.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Урок не знайдено")
    steps = list(
        (
            await session.scalars(
                select(LessonStep)
                .where(LessonStep.lesson_id == lesson_id)
                .order_by(LessonStep.step_order)
            )
        ).all()
    )

    # Find tasks recommended after this lesson
    tasks = list(
        (
            await session.scalars(
                select(LearningTask)
                .where(LearningTask.node_id == lesson.node_id)
                .order_by(LearningTask.sequence)
            )
        ).all()
    )

    recommended_tasks = []
    for t in tasks:
        prereqs = t.prerequisites if isinstance(t.prerequisites, list) else []
        has_this_lesson = any(
            isinstance(p, dict) and p.get("lesson_id") == lesson_id for p in prereqs
        )
        if has_this_lesson:
            recommended_tasks.append(
                {
                    "id": t.id,
                    "title": t.title,
                    "brief": t.brief,
                    "estimated_minutes": t.estimated_minutes,
                    "task_kind": t.task_kind,
                    "prerequisites": prereqs,
                }
            )

    return {
        "id": lesson.id,
        "title": lesson.title,
        "outcome": lesson.outcome,
        "content_markdown": lesson.content_markdown,
        "steps": [
            {
                "id": s.id,
                "title": s.title,
                "content_markdown": s.content_markdown,
                "code_example": s.code_example,
                "step_order": s.step_order,
                "micro_task": s.micro_task,
            }
            for s in steps
        ],
        "node_id": lesson.node_id,
        "recommended_tasks": recommended_tasks,
    }


@router.post("/lessons/{lesson_id}/complete")
async def complete_lesson(
    lesson_id: str, user_id: str = UserId, session: AsyncSession = DBSession
) -> dict:
    lesson = await session.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Урок не знайдено")
    activity = UserActivity(user_id=user_id, activity_type="lesson_view", reference_id=lesson_id)
    session.add(activity)
    await session.commit()
    return {"status": "ok"}
