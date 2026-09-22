from datetime import UTC, datetime

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import ProgressInput
from app.core.security import current_user_id
from app.db.models import (
    LearningTask,
    Lesson,
    QuizAttempt,
    ReviewCard,
    RoadmapNode,
    UserTaskProgress,
)
from app.db.session import get_session
from app.services.sm2 import schedule_review

router = APIRouter(tags=["learning"])


@router.get("/roadmap")
async def get_roadmap(
    user_id: str = Depends(current_user_id), session: AsyncSession = Depends(get_session)
) -> dict:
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
    completed_by_node = {
        node.id: sum(
            1 for task in tasks if task.node_id == node.id and progress.get(task.id) == "completed"
        )
        for node in nodes
    }
    task_count = {node.id: sum(1 for task in tasks if task.node_id == node.id) for node in nodes}
    result = []
    for node in nodes:
        prerequisites_met = all(
            completed_by_node.get(prerequisite, 0) >= task_count.get(prerequisite, 1)
            for prerequisite in node.prerequisites
        )
        result.append(
            {
                "id": node.id,
                "title": node.title,
                "summary": node.summary,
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
                        "content_markdown": lesson.content_markdown,
                    }
                    for lesson in lessons
                    if lesson.node_id == node.id
                ],
                "tasks": [
                    {
                        "id": task.id,
                        "title": task.title,
                        "brief": task.brief,
                        "kind": task.task_kind,
                        "estimated_minutes": task.estimated_minutes,
                        "acceptance_criteria": task.acceptance_criteria,
                        "starter_code": task.starter_code,
                        "status": progress.get(task.id, "not_started"),
                    }
                    for task in tasks
                    if task.node_id == node.id
                ],
            }
        )
    return {"nodes": result}


@router.post("/tasks/{task_id}/progress")
async def set_task_progress(
    task_id: str,
    payload: ProgressInput,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    if not await session.get(LearningTask, task_id):
        raise HTTPException(status_code=404, detail="Завдання не знайдено")
    progress = await session.scalar(
        select(UserTaskProgress).where(
            UserTaskProgress.user_id == user_id, UserTaskProgress.task_id == task_id
        )
    )
    if progress is None:
        progress = UserTaskProgress(user_id=user_id, task_id=task_id)
        session.add(progress)
    progress.status = payload.status
    progress.self_rating = payload.self_rating
    progress.completed_at = datetime.now(UTC) if payload.status == "completed" else None
    if payload.status == "completed":
        card = await session.scalar(
            select(ReviewCard).where(ReviewCard.user_id == user_id, ReviewCard.source_id == task_id)
        )
        if card is None:
            card = ReviewCard(user_id=user_id, source_id=task_id)
            session.add(card)
        schedule = schedule_review(
            payload.self_rating if payload.self_rating is not None else 4,
            card.ease_factor,
            card.interval_days,
            card.repetitions,
        )
        card.ease_factor = schedule.ease_factor
        card.interval_days = schedule.interval_days
        card.repetitions = schedule.repetitions
        card.due_at = schedule.due_at
    await session.commit()
    return {"task_id": task_id, "status": progress.status}


@router.get("/daily-plan")
async def daily_plan(
    user_id: str = Depends(current_user_id), session: AsyncSession = Depends(get_session)
) -> dict:
    tasks = list(
        (await session.scalars(select(LearningTask).order_by(LearningTask.sequence))).all()
    )
    nodes = list((await session.scalars(select(RoadmapNode).order_by(RoadmapNode.sequence))).all())
    progress_rows = list(
        (
            await session.scalars(
                select(UserTaskProgress).where(UserTaskProgress.user_id == user_id)
            )
        ).all()
    )
    completed = {row.task_id for row in progress_rows if row.status == "completed"}
    task_count = {node.id: sum(task.node_id == node.id for task in tasks) for node in nodes}
    completed_by_node = {
        node.id: sum(task.node_id == node.id and task.id in completed for task in tasks)
        for node in nodes
    }
    unlocked = {
        node.id
        for node in nodes
        if not node.prerequisites
        or all(
            completed_by_node.get(prerequisite, 0) >= task_count.get(prerequisite, 1)
            for prerequisite in node.prerequisites
        )
    }
    due_cards = list(
        (
            await session.scalars(
                select(ReviewCard)
                .where(ReviewCard.user_id == user_id, ReviewCard.due_at <= datetime.now(UTC))
                .limit(3)
            )
        ).all()
    )
    by_id = {task.id: task for task in tasks}
    reviews = [by_id[card.source_id].title for card in due_cards if card.source_id in by_id]
    next_tasks = [task for task in tasks if task.node_id in unlocked and task.id not in completed][
        :2
    ]
    return {
        "reviews": reviews,
        "next_tasks": [
            {"id": task.id, "title": task.title, "minutes": task.estimated_minutes}
            for task in next_tasks
        ],
        "recommended_minutes": sum(task.estimated_minutes for task in next_tasks)
        + 15 * len(reviews),
        "why": "Спочатку поверніть знання, які можуть забуватися, а потім зробіть одну-дві нові практичні дії.",
    }


@router.get("/dashboard")
async def dashboard(
    user_id: str = Depends(current_user_id), session: AsyncSession = Depends(get_session)
) -> dict:
    tasks = list((await session.scalars(select(LearningTask))).all())
    progress_rows = list(
        (
            await session.scalars(
                select(UserTaskProgress).where(UserTaskProgress.user_id == user_id)
            )
        ).all()
    )
    done = sum(1 for row in progress_rows if row.status == "completed")
    attempts = list(
        (
            await session.scalars(
                select(QuizAttempt)
                .where(QuizAttempt.user_id == user_id)
                .order_by(QuizAttempt.created_at.desc())
            )
        ).all()
    )
    latest_scores: dict[str, float] = {}
    for attempt in attempts:
        latest_scores.setdefault(attempt.node_id, attempt.score)
    quiz_average = (
        round(sum(latest_scores.values()) / len(latest_scores) * 100) if latest_scores else None
    )
    practice_readiness = done / len(tasks) if tasks else 0
    knowledge_readiness = (quiz_average or 0) / 100
    readiness = (
        round((practice_readiness * 0.7 + knowledge_readiness * 0.3) * 100)
        if quiz_average is not None
        else round(practice_readiness * 100)
    )
    next_task = next(
        (
            task
            for task in tasks
            if task.id not in {row.task_id for row in progress_rows if row.status == "completed"}
        ),
        None,
    )
    reviews_due = await session.scalar(
        select(func.count())
        .select_from(ReviewCard)
        .where(ReviewCard.user_id == user_id, ReviewCard.due_at <= datetime.now(UTC))
    )
    return {
        "completed_tasks": done,
        "total_tasks": len(tasks),
        "readiness_percent": readiness,
        "reviews_due": reviews_due or 0,
        "quiz_average_percent": quiz_average,
        "weakest_node_id": min(latest_scores, key=latest_scores.get) if latest_scores else None,
        "next_action": (
            f"Наступне: {next_task.title}"
            if next_task
            else "Усі практики завершено — оберіть pet-проєкт і mock interview."
        ),
    }
