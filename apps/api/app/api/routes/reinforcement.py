from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException
from pydantic import BaseModel
from sqlalchemy import desc, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.core.config import get_settings
from app.db.models import (
    LearningTask,
    ReinforcementTask,
    RoadmapNode,
    UserActivity,
    UserReinforcementProgress,
    UserTaskProgress,
)
from app.services.xp import award_xp

router = APIRouter(prefix="/reinforcement", tags=["reinforcement"])


class ReinforcementSubmitInput(BaseModel):
    code_or_answer: str


def _utc(value: datetime) -> datetime:
    # Completions are stored in UTC; SQLite may deserialize without tzinfo.
    return value.replace(tzinfo=UTC) if value.tzinfo is None else value.astimezone(UTC)


@router.get("/available")
async def get_available_reinforcement(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> list[dict]:
    """Returns reinforcement tasks for unlocked or completed modules."""
    nodes = list((await session.scalars(select(RoadmapNode).order_by(RoadmapNode.sequence))).all())
    now = datetime.now(UTC)

    if not nodes:
        return []
    loaded_node_ids = [node.id for node in nodes]
    nodes_with_tasks = set((await session.scalars(
        select(LearningTask.node_id)
        .where(LearningTask.node_id.in_(loaded_node_ids))
        .distinct()
    )).all())
    if not nodes_with_tasks:
        return []
    completed_nodes = set((await session.scalars(
        select(LearningTask.node_id)
        .select_from(UserTaskProgress)
        .join(LearningTask, UserTaskProgress.task_id == LearningTask.id)
        .where(
            UserTaskProgress.user_id == user_id,
            UserTaskProgress.status == "completed",
            LearningTask.node_id.in_(nodes_with_tasks),
        )
        .distinct()
    )).all())

    # Retain the existing per-node authored read order, which has no ORDER BY.
    included = []
    for node in nodes:
        if node.id not in nodes_with_tasks:
            continue
        rf_tasks = list((await session.scalars(
            select(ReinforcementTask).where(ReinforcementTask.node_id == node.id)
        )).all())
        # Existing eligibility: at least one owner completion or the first module.
        is_eligible = node.id in completed_nodes or node.sequence == 1
        included.extend((node, task, is_eligible) for task in rf_tasks)

    if not included:
        return []
    progress_rows = await session.execute(
        select(UserReinforcementProgress.reinforcement_task_id, UserReinforcementProgress.completed_at)
        .where(
            UserReinforcementProgress.user_id == user_id,
            UserReinforcementProgress.reinforcement_task_id.in_([task.id for _, task, _ in included]),
        )
        .order_by(desc(UserReinforcementProgress.completed_at))
    )
    # The owner/task pair is unique; first row also preserves the previous
    # latest-completion behavior if a legacy database has duplicate rows.
    completed_at_by_task = {}
    for task_id, completed_at in progress_rows.all():
        completed_at_by_task.setdefault(task_id, completed_at)

    result = []
    for node, task, is_eligible in included:
        is_available = is_eligible
        cooldown_remaining_hours = 0
        completed_at = completed_at_by_task.get(task.id)
        if completed_at:
            cooldown_delta = (
                _utc(completed_at) + timedelta(days=task.cooldown_days) - now
            )
            if cooldown_delta.total_seconds() > 0:
                is_available = False
                cooldown_remaining_hours = int(cooldown_delta.total_seconds() // 3600)

        result.append(
            {
                "id": task.id,
                "node_id": node.id,
                "node_title": node.title,
                "title": task.title,
                "prompt": task.prompt,
                "task_kind": task.task_kind,
                "starter_code": task.starter_code or "",
                "solution_criteria": task.solution_criteria or [],
                "bonus_xp": task.bonus_xp,
                "cooldown_days": task.cooldown_days,
                "is_available": is_available,
                "is_completed_once": task.id in completed_at_by_task,
                "cooldown_remaining_hours": cooldown_remaining_hours,
            }
        )

    return result


@router.post("/{task_id}/submit")
async def submit_reinforcement(
    task_id: str,
    payload: ReinforcementSubmitInput,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    """Submits solution for reinforcement task, awards bonus XP."""
    if get_settings().retention_enabled:
        raise HTTPException(status_code=409, detail="use_new_attempt_flow")
    task = await session.get(ReinforcementTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Закріплююче завдання не знайдено")

    if not payload.code_or_answer.strip():
        raise HTTPException(status_code=422, detail="Будь ласка, введіть відповідь або код")

    now = datetime.now(UTC)

    # Record completion
    progress = UserReinforcementProgress(
        user_id=user_id,
        reinforcement_task_id=task.id,
        completed_at=now,
        xp_awarded=task.bonus_xp,
    )
    session.add(progress)

    # Award XP
    new_xp, new_level, did_level_up = await award_xp(
        session=session,
        user_id=user_id,
        amount=task.bonus_xp,
        reason=f"Закріплення: {task.title}",
        source_type="reinforcement",
        source_id=task.id,
    )

    # Log activity
    activity = UserActivity(
        user_id=user_id,
        activity_type="reinforcement_task",
        reference_id=task.id,
        duration_seconds=180,
    )
    session.add(activity)

    await session.commit()

    return {
        "status": "success",
        "xp_awarded": task.bonus_xp,
        "total_xp": new_xp,
        "level": new_level,
        "did_level_up": did_level_up,
        "message": f"Чудова робота! Завдання закріплено. +{task.bonus_xp} XP додано!",
    }
