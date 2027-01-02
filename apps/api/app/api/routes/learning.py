from datetime import UTC, datetime

from fastapi import APIRouter, Depends
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import get_settings
from app.core.security import current_user_id
from app.db.models import (
    LearningTask,
    QuizAttempt,
    ReviewCard,
    RoadmapNode,
    UserTaskProgress,
)
from app.db.session import get_session

router = APIRouter(tags=["learning"])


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
        or all(completed_by_node.get(p, 0) >= task_count.get(p, 1) for p in node.prerequisites)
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
    canonical = get_settings().retention_enabled
    tasks = list((await session.scalars(select(LearningTask))).all())
    progress_rows = (await session.execute(
        select(UserTaskProgress.task_id, UserTaskProgress.status)
        .where(UserTaskProgress.user_id == user_id)
    )).all()
    # Keep the existing completed-row count, including any legacy orphan rows.
    done = 0
    completed_ids = set()
    for row in progress_rows:
        if row.status == "completed":
            done += 1
            completed_ids.add(row.task_id)
    current_done = sum(task.id in completed_ids for task in tasks)
    latest_scores: dict[str, float] = {}
    quiz_average = readiness = None
    if not canonical:
        attempts = list(
            (
                await session.scalars(
                    select(QuizAttempt)
                    .where(QuizAttempt.user_id == user_id)
                    .order_by(QuizAttempt.created_at.desc())
                )
            ).all()
        )
        for attempt in attempts:
            latest_scores.setdefault(attempt.node_id, attempt.score)
        quiz_average = (
            round(sum(latest_scores.values()) / len(latest_scores) * 100) if latest_scores else None
        )
        practice_readiness = current_done / len(tasks) if tasks else 0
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
            if task.id not in completed_ids
        ),
        None,
    )
    reviews_due = None
    if not canonical:
        reviews_due = await session.scalar(
            select(func.count())
            .select_from(ReviewCard)
            .where(ReviewCard.user_id == user_id, ReviewCard.due_at <= datetime.now(UTC))
        )
    return {
        "completed_tasks": done,
        "current_completed_tasks": current_done,
        "total_tasks": len(tasks),
        "readiness_percent": readiness,
        "reviews_due": None if canonical else reviews_due or 0,
        "quiz_average_percent": quiz_average,
        "weakest_node_id": min(latest_scores, key=latest_scores.get) if latest_scores else None,
        "next_action": f"Наступне: {next_task.title}"
        if next_task
        else "Усі практики завершено — оберіть pet-проєкт і mock interview.",
    }
