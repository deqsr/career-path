from typing import Annotated

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.db.models import (
    LearningTask,
    Lesson,
    LessonStep,
    QuizAttempt,
    QuizQuestion,
    RoadmapNode,
    UserLessonProgress,
    UserTaskProgress,
)
from app.services.adaptive_path import recommend_next_step, recommend_revision_sequence

router = APIRouter(tags=["roadmap"])


@router.get("/roadmap/next-step")
async def get_next_step(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Suggest a single reviewable skill; never change the learner's plan or score."""
    return await recommend_next_step(session, user_id)


@router.get("/roadmap/revision-sequence")
async def get_revision_sequence(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
    focus_module_id: Annotated[str | None, Query(min_length=1, max_length=64)] = None,
) -> dict:
    """Suggest up to three eligible authored revision priorities, optionally scoped to a module."""
    return await recommend_revision_sequence(session, user_id, focus_module_id)


def _target_lesson_id(task: LearningTask) -> str | None:
    target = task.target_lesson_id
    if not target and task.prerequisites and isinstance(task.prerequisites, list):
        target = task.prerequisites[-1].get("lesson_id")
    return target


def _task_is_unlocked(task: LearningTask, status: str, completed_lessons: set[str], has_lessons: bool) -> bool:
    target = _target_lesson_id(task)
    return bool(
        status == "completed"
        or (target and target in completed_lessons)
        or (not target and not has_lessons)
    )


@router.get("/roadmap")
async def get_roadmap(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Returns complete roadmap hierarchy with user progress and unlocked status."""
    nodes = list((await session.scalars(select(RoadmapNode).order_by(RoadmapNode.sequence))).all())
    tasks = list(
        (await session.scalars(select(LearningTask).order_by(LearningTask.sequence))).all()
    )
    lessons = list((await session.scalars(select(Lesson).order_by(Lesson.sequence))).all())
    progress_rows = list(
        (
            await session.scalars(
                select(UserTaskProgress).where(UserTaskProgress.user_id == user_id)
            )
        ).all()
    )
    progress = {row.task_id: row.status for row in progress_rows}
    # One account-scoped read for the same task access rule as module detail.
    completed_lessons = set((await session.scalars(select(UserLessonProgress.lesson_id).where(
        UserLessonProgress.user_id == user_id, UserLessonProgress.is_completed.is_(True),
    ))).all())
    lesson_ids_by_node: dict[str, set[str]] = {}
    for lesson in lessons:
        lesson_ids_by_node.setdefault(lesson.node_id, set()).add(lesson.id)

    completed_by_node = {
        node.id: sum(
            1 for task in tasks if task.node_id == node.id and progress.get(task.id) == "completed"
        )
        for node in nodes
    }
    task_count = {node.id: sum(1 for task in tasks if task.node_id == node.id) for node in nodes}

    result = []
    for node in nodes:
        node_lesson_ids = lesson_ids_by_node.get(node.id, set())
        completed_node_lessons = completed_lessons & node_lesson_ids
        prerequisites_met = all(
            completed_by_node.get(prerequisite, 0) >= task_count.get(prerequisite, 1)
            for prerequisite in node.prerequisites
        )
        result.append(
            {
                "id": node.id,
                "title": node.title,
                "summary": node.summary,
                "sequence": node.sequence,
                "estimated_hours": node.estimated_hours,
                "prerequisites": node.prerequisites,
                "market_relevance": node.market_relevance,
                "unlocked": not node.prerequisites or prerequisites_met,
                "completed_tasks": completed_by_node[node.id],
                "task_count": task_count[node.id],
                "lessons": [
                    {
                        "id": lesson.id,
                        "title": lesson.title,
                        "outcome": lesson.outcome,
                        "sequence": lesson.sequence,
                    }
                    for lesson in lessons
                    if lesson.node_id == node.id
                ],

                "tasks": [
                    {
                        "id": t.id,
                        "title": t.title,
                        "brief": t.brief,
                        "task_kind": t.task_kind,
                        "estimated_minutes": t.estimated_minutes,
                        "acceptance_criteria": t.acceptance_criteria,
                        "starter_code": t.starter_code,
                        "status": progress.get(t.id, "not_started"),
                        "target_lesson_id": t.target_lesson_id,
                        "is_unlocked": _task_is_unlocked(t, progress.get(t.id, "not_started"),
                                                         completed_node_lessons, bool(node_lesson_ids)),
                    }
                    for t in tasks
                    if t.node_id == node.id
                ],
            }
        )

    return {"nodes": result}


@router.get("/modules/{node_id}")
async def get_module(
    node_id: str,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
    locale: str | None = None,
) -> dict:
    """Returns detailed module content: lessons with steps, tasks with user progress, and quiz info."""
    node = await session.get(RoadmapNode, node_id)
    if not node:
        raise HTTPException(status_code=404, detail="Модуль не знайдено")

    lessons = list(
        (
            await session.scalars(
                select(Lesson).where(Lesson.node_id == node_id).order_by(Lesson.sequence)
            )
        ).all()
    )

    tasks = list(
        (
            await session.scalars(
                select(LearningTask)
                .where(LearningTask.node_id == node_id)
                .order_by(LearningTask.sequence)
            )
        ).all()
    )

    progress_rows = list(
        (
            await session.scalars(
                select(UserTaskProgress).where(
                    UserTaskProgress.user_id == user_id,
                    UserTaskProgress.task_id.in_([t.id for t in tasks]),
                )
            )
        ).all()
    )
    progress_map = {p.task_id: p.status for p in progress_rows}

    # Query lesson completion progress
    lesson_progress_rows = list(
        (
            await session.scalars(
                select(UserLessonProgress).where(
                    UserLessonProgress.user_id == user_id,
                    UserLessonProgress.lesson_id.in_([lesson.id for lesson in lessons]),
                )
            )
        ).all()
    )
    completed_lessons = {p.lesson_id for p in lesson_progress_rows if p.is_completed}

    # Count only the loaded authored lessons in one grouped read.
    steps_by_lesson: dict[str, int] = {}
    if lessons:
        count_rows = await session.execute(
            select(LessonStep.lesson_id, func.count(LessonStep.id))
            .where(LessonStep.lesson_id.in_([lesson.id for lesson in lessons]))
            .group_by(LessonStep.lesson_id)
        )
        steps_by_lesson = {lesson_id: count for lesson_id, count in count_rows.all()}

    # Lessons with steps and completion status
    lessons_out = []
    for lesson in lessons:
        lessons_out.append(
            {
                "id": lesson.id,
                "title": lesson.title,
                "outcome": lesson.outcome,
                "sequence": lesson.sequence,
                "steps_count": steps_by_lesson.get(lesson.id, 0),
                "is_completed": lesson.id in completed_lessons,
            }
        )


    # Map lesson titles and sequences
    lesson_title_map = {lesson.id: lesson.title for lesson in lessons}
    lesson_seq_map = {lesson.id: lesson.sequence for lesson in lessons}

    # Tasks with user status and unlock determination
    tasks_out = []
    for t in tasks:
        t_status = progress_map.get(t.id, "not_started")
        target_lesson = _target_lesson_id(t)
        is_unlocked = _task_is_unlocked(t, t_status, completed_lessons, bool(lessons))

        tasks_out.append(
            {
                "id": t.id,
                "title": t.title,
                "brief": t.brief,
                "task_kind": t.task_kind,
                "estimated_minutes": t.estimated_minutes,
                "acceptance_criteria": t.acceptance_criteria,
                "starter_code": t.starter_code,
                "status": t_status,
                "sequence": t.sequence,
                "target_lesson_id": target_lesson,
                "target_lesson_title": lesson_title_map.get(target_lesson) if target_lesson else None,
                "target_lesson_seq": lesson_seq_map.get(target_lesson) if target_lesson else None,
                "is_unlocked": is_unlocked,
                "bonus_xp": getattr(t, "bonus_xp", 50) or 50,
            }
        )

    # Quiz info
    quiz_questions_count = (
        await session.scalar(
            select(func.count(QuizQuestion.id)).where(QuizQuestion.node_id == node_id)
        )
        or 0
    )

    best_attempt = await session.scalar(
        select(func.max(QuizAttempt.score)).where(
            QuizAttempt.user_id == user_id,
            QuizAttempt.node_id == node_id,
        )
    )

    detail = {
        "id": node.id,
        "title": node.title,
        "summary": node.summary,
        "sequence": node.sequence,
        "estimated_hours": node.estimated_hours,
        "market_relevance": node.market_relevance,
        "prerequisites": node.prerequisites,
        "lessons": lessons_out,
        "tasks": tasks_out,
        "quiz": {
            "questions_count": quiz_questions_count,
            "best_score": round(best_attempt) if best_attempt is not None else None,
        },
    }

    if locale is None:
        return detail
    # Localized module metadata does not alter the roadmap or adaptive routes.
    from starlette.concurrency import run_in_threadpool

    from app.content.locales import localize_module

    return await run_in_threadpool(localize_module, detail, locale)
