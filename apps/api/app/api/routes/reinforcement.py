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

    result = []
    for node in nodes:
        # Check task completion count in this node
        total_tasks = list(
            (await session.scalars(select(LearningTask).where(LearningTask.node_id == node.id))).all()
        )
        if not total_tasks:
            continue

        done_tasks = list(
            (
                await session.scalars(
                    select(UserTaskProgress).where(
                        UserTaskProgress.user_id == user_id,
                        UserTaskProgress.task_id.in_([t.id for t in total_tasks]),
                        UserTaskProgress.status == "completed",
                    )
                )
            ).all()
        )

        # Module is considered eligible if at least 1 task or >= 50% completed
        is_eligible = len(done_tasks) >= 1 or node.sequence == 1

        rf_tasks = list(
            (
                await session.scalars(
                    select(ReinforcementTask).where(ReinforcementTask.node_id == node.id)
                )
            ).all()
        )

        for task in rf_tasks:
            # Check latest completion
            last_progress = await session.scalar(
                select(UserReinforcementProgress)
                .where(
                    UserReinforcementProgress.user_id == user_id,
                    UserReinforcementProgress.reinforcement_task_id == task.id,
                )
                .order_by(desc(UserReinforcementProgress.completed_at))
            )

            is_available = is_eligible
            cooldown_remaining_hours = 0
            if last_progress and last_progress.completed_at:
                cooldown_delta = (
                    _utc(last_progress.completed_at) + timedelta(days=task.cooldown_days) - now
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
                    "is_completed_once": last_progress is not None,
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
