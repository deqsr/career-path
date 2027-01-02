from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from starlette.concurrency import run_in_threadpool

from app.api.deps import DBSession, UserId
from app.content.locales import localize_lesson
from app.db.models import (
    LearningTask,
    Lesson,
    LessonStep,
    UserActivity,
    UserLessonProgress,
    UserTaskProgress,
)
from app.services.card_generator import sync_user_cards
from app.services.xp import award_xp


class StepProgressPayload(BaseModel):
    step_data: dict | None = None


router = APIRouter(tags=["lessons"])


@router.get("/lessons/{lesson_id}")
async def get_lesson(
    lesson_id: str, user_id: str = UserId, session: AsyncSession = DBSession, locale: str | None = None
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

    # Check user completion status
    lesson_progress = await session.scalar(
        select(UserLessonProgress).where(
            UserLessonProgress.user_id == user_id,
            UserLessonProgress.lesson_id == lesson_id,
        )
    )
    is_completed = bool(lesson_progress and lesson_progress.is_completed)

    # Find tasks recommended after this lesson
    tasks = list(
        (
            await session.execute(
                select(LearningTask.id, LearningTask.title, LearningTask.brief,
                       LearningTask.estimated_minutes, LearningTask.task_kind,
                       LearningTask.prerequisites, LearningTask.target_lesson_id)
                .where(LearningTask.node_id == lesson.node_id)
                .order_by(LearningTask.sequence)
            )
        ).all()
    )

    task_progresses = list(
        (
            await session.execute(
                select(UserTaskProgress.task_id, UserTaskProgress.status).where(
                    UserTaskProgress.user_id == user_id,
                    UserTaskProgress.task_id.in_([t.id for t in tasks]),
                )
            )
        ).all()
    ) if tasks else []
    progress_map = {p.task_id: p.status for p in task_progresses}

    unlocked_tasks = []
    related_tasks = []
    for t in tasks:
        prereqs = t.prerequisites if isinstance(t.prerequisites, list) else []
        target = getattr(t, "target_lesson_id", None)
        if not target and prereqs:
            target = prereqs[-1].get("lesson_id")

        has_this_lesson = any(
            isinstance(p, dict) and p.get("lesson_id") == lesson_id for p in prereqs
        )

        t_status = progress_map.get(t.id, "not_started")
        task_dict = {
            "id": t.id,
            "title": t.title,
            "brief": t.brief,
            "estimated_minutes": t.estimated_minutes,
            "task_kind": t.task_kind,
            "prerequisites": prereqs,
            "status": t_status,
            "is_completed": t_status == "completed",
        }

        if target == lesson_id:
            unlocked_tasks.append(task_dict)
        elif has_this_lesson:
            related_tasks.append(task_dict)

    # Prioritize tasks that are directly unlocked by completing this lesson
    recommended_tasks = unlocked_tasks if unlocked_tasks else related_tasks

    detail = {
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
        "is_completed": is_completed,
        "step_data": lesson_progress.step_data if lesson_progress else None,
    }

    if locale is None:
        return detail
    return await run_in_threadpool(localize_lesson, detail, locale)


@router.post("/lessons/{lesson_id}/step-progress")
async def save_lesson_step_progress(
    lesson_id: str,
    payload: StepProgressPayload,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    lesson = await session.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Урок не знайдено")
    progress = await session.scalar(
        select(UserLessonProgress).where(
            UserLessonProgress.user_id == user_id,
            UserLessonProgress.lesson_id == lesson_id,
        )
    )
    if not progress:
        progress = UserLessonProgress(
            user_id=user_id,
            lesson_id=lesson_id,
            is_completed=False,
            step_data=payload.step_data,
        )
        session.add(progress)
    else:
        if payload.step_data is not None:
            progress.step_data = payload.step_data
    await session.commit()
    return {"status": "ok"}


@router.post("/lessons/{lesson_id}/complete")
async def complete_lesson(
    lesson_id: str,
    payload: StepProgressPayload | None = None,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    lesson = await session.get(Lesson, lesson_id)
    if not lesson:
        raise HTTPException(status_code=404, detail="Урок не знайдено")

    progress = await session.scalar(
        select(UserLessonProgress).where(
            UserLessonProgress.user_id == user_id,
            UserLessonProgress.lesson_id == lesson_id,
        )
    )
    was_completed = bool(progress and progress.is_completed)
    if not progress:
        progress = UserLessonProgress(
            user_id=user_id,
            lesson_id=lesson_id,
            is_completed=True,
            completed_at=datetime.now(UTC),
            step_data=payload.step_data if payload else None,
        )
        session.add(progress)
    else:
        progress.is_completed = True
        if not was_completed:
            progress.completed_at = datetime.now(UTC)
        if payload and payload.step_data is not None:
            progress.step_data = payload.step_data

    if not was_completed:
        # Log activity
        activity = UserActivity(
            user_id=user_id,
            activity_type="lesson_completion",
            reference_id=lesson_id,
        )
        session.add(activity)

        # Award +25 XP
        await award_xp(
            session=session,
            user_id=user_id,
            amount=25,
            reason=f"Опрацьовано теоретичний урок: {lesson.title}",
            source_type="lesson",
            source_id=lesson_id,
        )

    # Canonical mode enrols authored objectives; legacy mode preserves its
    # historical card flow until the rollout flag is enabled.
    from app.core.config import get_settings
    if get_settings().retention_enabled:
        from app.services.review_catalog import enrol_user
        await session.flush()
        await enrol_user(session=session, user_id=user_id)
    else:
        await sync_user_cards(session=session, user_id=user_id)

    await session.commit()
    return {"status": "ok", "is_completed": True}
