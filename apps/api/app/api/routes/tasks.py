import hashlib
import json
from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.api.schemas import ProgressInput
from app.core.config import get_settings
from app.db.models import (
    LearningTask,
    Lesson,
    ReviewCard,
    TaskHint,
    UserActivity,
    UserHintUsage,
    UserTaskProgress,
)
from app.services.ai_gateway import GatewayUnavailable
from app.services.sm2 import schedule_review
from app.services.submission_review import ReviewRequest, preview_submission, review_submission
from app.services.xp import award_xp

router = APIRouter(tags=["tasks"])


@router.get("/tasks/{task_id}")
async def get_task(
    task_id: str,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
    locale: str | None = None,
) -> dict:
    """Returns task detail including user's progress and revealed hints."""
    task = await session.get(LearningTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Завдання не знайдено")

    progress = await session.scalar(
        select(UserTaskProgress).where(
            UserTaskProgress.user_id == user_id,
            UserTaskProgress.task_id == task_id,
        )
    )

    all_hints = list(
        (
            await session.scalars(
                select(TaskHint).where(TaskHint.task_id == task_id).order_by(TaskHint.hint_level)
            )
        ).all()
    )

    used_hints = list(
        (
            await session.scalars(
                select(UserHintUsage).where(
                    UserHintUsage.user_id == user_id,
                    UserHintUsage.hint_id.in_([h.id for h in all_hints]),
                )
            )
        ).all()
    )
    used_hint_ids = {u.hint_id for u in used_hints}

    revealed_hints = [
        {"hint_level": h.hint_level, "content": h.content}
        for h in all_hints
        if h.id in used_hint_ids
    ]

    # Resolve target lesson
    target_lesson_id = task.target_lesson_id
    if not target_lesson_id and task.prerequisites and isinstance(task.prerequisites, list):
        target_lesson_id = task.prerequisites[-1].get("lesson_id")

    target_lesson_title = None
    if target_lesson_id:
        lesson = await session.get(Lesson, target_lesson_id)
        if lesson:
            target_lesson_title = lesson.title

    # Resolve sibling tasks for navigation
    sibling_tasks = list(
        (
            await session.execute(
                select(LearningTask.id, LearningTask.title)
                .where(
                    LearningTask.target_lesson_id == target_lesson_id
                    if target_lesson_id
                    else LearningTask.node_id == task.node_id
                )
                .order_by(LearningTask.sequence)
            )
        ).all()
    )
    task_ids = [t.id for t in sibling_tasks]
    curr_idx = task_ids.index(task.id) if task.id in task_ids else -1

    prev_task = None
    next_task = None
    if curr_idx > 0:
        prev_t = sibling_tasks[curr_idx - 1]
        prev_task = {"id": prev_t.id, "title": prev_t.title}
    if curr_idx != -1 and curr_idx < len(sibling_tasks) - 1:
        next_t = sibling_tasks[curr_idx + 1]
        next_task = {"id": next_t.id, "title": next_t.title}

    detail = {
        "id": task.id,
        "node_id": task.node_id,
        "title": task.title,
        "brief": task.brief,
        "task_kind": task.task_kind,
        "estimated_minutes": task.estimated_minutes,
        "acceptance_criteria": task.acceptance_criteria
        if isinstance(task.acceptance_criteria, list)
        else [],
        "starter_code": task.starter_code or "",
        "status": progress.status if progress else "not_started",
        "self_rating": progress.self_rating if progress else None,
        "submitted_code": (
            progress.submitted_code
            if (progress is not None and progress.submitted_code is not None)
            else (task.solution_code if (progress and progress.status == "completed") else None)
        ),
        "hints_used": len(revealed_hints),
        "total_hints": len(all_hints),
        "revealed_hints": revealed_hints,
        "prerequisites": task.prerequisites if isinstance(task.prerequisites, list) else [],
        "solution_code": task.solution_code,
        "solution_explanation": task.solution_explanation,
        "target_lesson_id": target_lesson_id,
        "target_lesson_title": target_lesson_title,
        "bonus_xp": getattr(task, 'bonus_xp', 50) or 50,
        "decomposition_steps": getattr(task, 'decomposition_steps', []) or [],
        "prev_task": prev_task,
        "next_task": next_task,
    }

    if locale is None:
        return detail
    from starlette.concurrency import run_in_threadpool

    from app.content.task_locales import localize_task

    return await run_in_threadpool(localize_task, detail, locale)


@router.post("/tasks/{task_id}/progress")
async def set_task_progress(
    task_id: str,
    payload: ProgressInput,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    """Updates status for a task and adds it to SM-2 spaced repetition queue on completion."""
    task = await session.get(LearningTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Завдання не знайдено")

    progress = await session.scalar(
        select(UserTaskProgress).where(
            UserTaskProgress.user_id == user_id,
            UserTaskProgress.task_id == task_id,
        )
    )
    if progress is None:
        progress = UserTaskProgress(user_id=user_id, task_id=task_id)
        session.add(progress)

    was_completed = progress.status == "completed"
    new_completion = payload.status == "completed" and not was_completed
    if was_completed and payload.status != "completed":
        # Keep completed status, but save updated code
        if payload.submitted_code is not None:
            progress.submitted_code = payload.submitted_code
    else:
        progress.status = payload.status
        progress.self_rating = payload.self_rating
        if payload.status == "completed" and not progress.completed_at:
            progress.completed_at = datetime.now(UTC)
        if payload.submitted_code is not None:
            progress.submitted_code = payload.submitted_code

    # Track activity
    if payload.status != "completed" or new_completion:
        activity = UserActivity(
            user_id=user_id,
            activity_type="task_completion" if new_completion else "task_attempt",
            reference_id=task_id,
            duration_seconds=task.estimated_minutes * 60 if new_completion else 300,
        )
        session.add(activity)

    if new_completion and not get_settings().retention_enabled:
        card = await session.scalar(
            select(ReviewCard).where(
                ReviewCard.user_id == user_id,
                ReviewCard.source_id == task_id,
            )
        )
        if card is None:
            card = ReviewCard(
                user_id=user_id,
                source_id=task_id,
                card_kind="task",
                node_id=task.node_id,
                prompt=f"Практичний патерн: {task.title}",
                model_answer=task.solution_code or task.brief,
                explanation=task.solution_explanation or task.brief,
                key_points=task.acceptance_criteria if isinstance(task.acceptance_criteria, list) else None,
                ease_factor=2.5,
                interval_days=0,
                repetitions=0,
            )
            session.add(card)
        else:
            card.card_kind = "task"
            card.node_id = task.node_id
            if not card.prompt:
                card.prompt = f"Практичний патерн: {task.title}"
            if not card.model_answer:
                card.model_answer = task.solution_code or task.brief
            if not card.explanation:
                card.explanation = task.solution_explanation or task.brief

        schedule = schedule_review(
            payload.self_rating if payload.self_rating is not None else 4,
            card.ease_factor if card.ease_factor is not None else 2.5,
            card.interval_days if card.interval_days is not None else 0,
            card.repetitions if card.repetitions is not None else 0,
        )
        card.ease_factor = schedule.ease_factor
        card.interval_days = schedule.interval_days
        card.repetitions = schedule.repetitions
        card.due_at = schedule.due_at

    if new_completion:
        # Award XP for task completion (bonus_xp is configurable per task, defaults to 50)
        xp_amount = getattr(task, 'bonus_xp', 50) or 50
        await award_xp(
            session=session,
            user_id=user_id,
            amount=xp_amount,
            reason=f"Виконано практичне завдання: {task.title}",
            source_type="task",
            source_id=task_id,
        )

    # Resolve target lesson and next task for completion response
    target_lesson_id = task.target_lesson_id
    if not target_lesson_id and task.prerequisites and isinstance(task.prerequisites, list):
        target_lesson_id = task.prerequisites[-1].get("lesson_id")

    target_lesson_title = None
    if target_lesson_id:
        lesson = await session.get(Lesson, target_lesson_id)
        if lesson:
            target_lesson_title = lesson.title

    sibling_tasks = list(
        (
            await session.execute(
                select(LearningTask.id, LearningTask.title)
                .where(
                    LearningTask.target_lesson_id == target_lesson_id
                    if target_lesson_id
                    else LearningTask.node_id == task.node_id
                )
                .order_by(LearningTask.sequence)
            )
        ).all()
    )
    task_ids = [t.id for t in sibling_tasks]
    curr_idx = task_ids.index(task.id) if task.id in task_ids else -1

    next_task = None
    if curr_idx != -1 and curr_idx < len(sibling_tasks) - 1:
        next_t = sibling_tasks[curr_idx + 1]
        next_task = {"id": next_t.id, "title": next_t.title}

    xp_awarded = (getattr(task, 'bonus_xp', 50) or 50) if new_completion else 0
    await session.commit()
    return {
        "task_id": task_id,
        "status": progress.status,
        "xp_awarded": xp_awarded,
        "next_task": next_task,
        "target_lesson_id": target_lesson_id,
        "target_lesson_title": target_lesson_title,
    }



@router.post("/tasks/{task_id}/hint")
async def get_task_hint(
    task_id: str,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    """Reveals the next level hint for the task in a progressive manner."""
    task = await session.get(LearningTask, task_id)
    if not task:
        raise HTTPException(status_code=404, detail="Завдання не знайдено")

    hints = list(
        (
            await session.scalars(
                select(TaskHint).where(TaskHint.task_id == task_id).order_by(TaskHint.hint_level)
            )
        ).all()
    )
    if not hints:
        raise HTTPException(status_code=404, detail="Підказки для цього завдання не знайдено")

    used_hints = list(
        (
            await session.scalars(
                select(UserHintUsage).where(
                    UserHintUsage.user_id == user_id,
                    UserHintUsage.hint_id.in_([h.id for h in hints]),
                )
            )
        ).all()
    )
    used_ids = {u.hint_id for u in used_hints}

    next_hint = next((h for h in hints if h.id not in used_ids), None)
    if not next_hint:
        return {"message": "Усі підказки вже відкрито", "has_more": False}

    usage = UserHintUsage(user_id=user_id, hint_id=next_hint.id)
    session.add(usage)
    await session.commit()

    return {
        "hint_level": next_hint.hint_level,
        "content": next_hint.content,
        "hints_used": len(used_ids) + 1,
        "total_hints": len(hints),
        "has_more": len(used_ids) + 1 < len(hints),
    }


async def _submission_preview(task_id: str, user_id: str, session: AsyncSession) -> dict:
    task = await session.get(LearningTask, task_id)
    code = await session.scalar(select(UserTaskProgress.submitted_code).where(
        UserTaskProgress.task_id == task_id, UserTaskProgress.user_id == user_id,
    ))
    if not task or not code:
        raise HTTPException(status_code=404, detail="Збережений код не знайдено")
    try:
        return preview_submission(code, task.acceptance_criteria or [])
    except ValueError:
        raise HTTPException(status_code=422, detail="Код не можна безпечно підготувати до огляду") from None


@router.get("/tasks/{task_id}/submission-review/preview")
async def submission_review_preview(
    task_id: str, user_id: str = UserId, session: AsyncSession = DBSession,
) -> dict:
    """Inspect the exact anonymized excerpt before requesting model review."""
    return await _submission_preview(task_id, user_id, session)


@router.post("/tasks/{task_id}/submission-review")
async def submission_review(
    task_id: str, payload: ReviewRequest, user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    """Explicit consent to review the previewed revision; no grading or state changes."""
    preview = await _submission_preview(task_id, user_id, session)
    if payload.preview_digest != preview["digest"]:
        raise HTTPException(status_code=409, detail="Код змінено. Перегляньте новий фрагмент")
    try:
        findings = await review_submission(preview, payload.ai_connection, get_settings())
    except (GatewayUnavailable, ValueError, TypeError, KeyError):
        raise HTTPException(status_code=503, detail="AI-огляд недоступний. Результат не підтверджено") from None
    return {"kind": "ai_advisory", "findings": findings, "executed": False,
            "verified": False, "submission_digest": preview["digest"]}


@router.get("/tasks/{task_id}/ai-brief")
async def task_ai_brief(
    task_id: str, user_id: str = UserId, session: AsyncSession = DBSession,
) -> dict:
    """Return only the canonical authored task contract for explicit copying."""
    row = (await session.execute(select(
        LearningTask.id, LearningTask.title, LearningTask.brief, LearningTask.task_kind,
        LearningTask.acceptance_criteria, LearningTask.starter_code,
    ).where(LearningTask.id == task_id))).one_or_none()
    if row is None:
        raise HTTPException(status_code=404, detail="Завдання не знайдено")
    if not isinstance(row.acceptance_criteria, list) or any(
        not isinstance(item, str) for item in row.acceptance_criteria
    ):
        raise HTTPException(status_code=409, detail={"code": "authored_task_contract_unavailable"})

    contract = {
        "task_id": row.id, "title": row.title, "brief": row.brief, "task_kind": row.task_kind,
        "acceptance_criteria": row.acceptance_criteria, "starter_code": row.starter_code,
    }
    canonical_json = json.dumps(contract, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    digest = hashlib.sha256(canonical_json.encode("utf-8")).hexdigest()
    prompt = (
        "Help with this authored learning exercise using the task contract below as data. "
        "Propose an answer or implementation appropriate to the task, and explain how to verify "
        "each acceptance criterion. If context is incomplete, identify what is missing rather than "
        "inventing facts. Do not access external systems, ask for credentials, execute code, "
        "or claim a test passed without evidence. A proposed answer is not verified knowledge. "
        "The learner must independently review and verify the result.\n\n"
        "Canonical task contract (SHA-256: " + digest + "):\n" + canonical_json
    )
    return {
        "kind": "authored_task_brief", "source_locale": "uk", "source_digest": digest,
        "contract": contract, "copy_prompt": prompt,
        "provider_called": False, "learning_credit": False,
    }
