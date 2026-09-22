from datetime import UTC, datetime

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.api.schemas.learning import ReviewSubmitInput
from app.db.models import LearningTask, QuizQuestion, ReviewCard, UserActivity
from app.services.sm2 import schedule_review
from app.services.xp import award_xp

router = APIRouter(tags=["review"])


@router.get("/review/today")
async def get_today_reviews(user_id: str = UserId, session: AsyncSession = DBSession) -> list[dict]:
    """Returns spaced repetition cards due for review today."""
    now = datetime.now(UTC)
    cards = list(
        (
            await session.scalars(
                select(ReviewCard)
                .where(ReviewCard.user_id == user_id, ReviewCard.due_at <= now)
                .order_by(ReviewCard.due_at)
            )
        ).all()
    )

    result = []
    for card in cards:
        # Resolve source content (LearningTask or QuizQuestion)
        task = await session.get(LearningTask, card.source_id)
        if task:
            prompt = f"Повторіть практичне завдання: {task.title}"
            summary = task.brief
            source_type = "task"
        else:
            quiz = await session.get(QuizQuestion, card.source_id)
            if quiz:
                prompt = quiz.prompt
                summary = quiz.explanation
                source_type = "quiz"
            else:
                prompt = f"Картка #{card.source_id}"
                summary = "Згадайте ключові концепції цього блоку"
                source_type = "concept"

        result.append(
            {
                "id": card.id,
                "source_id": card.source_id,
                "source_type": source_type,
                "prompt": prompt,
                "summary": summary,
                "ease_factor": card.ease_factor,
                "interval_days": card.interval_days,
                "repetitions": card.repetitions,
                "due_at": card.due_at.isoformat() if card.due_at else None,
            }
        )

    return result


@router.post("/review/submit")
async def submit_review(
    payload: ReviewSubmitInput,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    """Processes SM-2 rating (0-5) and schedules next review timestamp."""
    card = await session.get(ReviewCard, payload.card_id)
    if not card or card.user_id != user_id:
        raise HTTPException(status_code=404, detail="Картку не знайдено")

    schedule = schedule_review(
        payload.quality,
        card.ease_factor,
        card.interval_days,
        card.repetitions,
    )
    card.ease_factor = schedule.ease_factor
    card.interval_days = schedule.interval_days
    card.repetitions = schedule.repetitions
    card.due_at = schedule.due_at

    # Log user review session activity
    activity = UserActivity(
        user_id=user_id,
        activity_type="review_session",
        reference_id=card.source_id,
        duration_seconds=60,
    )
    session.add(activity)

    # Award +10 XP for spaced repetition review
    await award_xp(
        session=session,
        user_id=user_id,
        amount=10,
        reason="Інтервальне повторення картки знань",
        source_type="review",
        source_id=card.id,
    )

    await session.commit()


    return {
        "status": "ok",
        "card_id": card.id,
        "interval_days": card.interval_days,
        "next_review": card.due_at.isoformat() if card.due_at else None,
        "repetitions": card.repetitions,
    }


@router.get("/review/stats")
async def review_stats(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Returns summary stats for the user's spaced repetition system."""
    now = datetime.now(UTC)
    total_cards = (
        await session.scalar(select(func.count(ReviewCard.id)).where(ReviewCard.user_id == user_id))
        or 0
    )

    due_today = (
        await session.scalar(
            select(func.count(ReviewCard.id)).where(
                ReviewCard.user_id == user_id,
                ReviewCard.due_at <= now,
            )
        )
        or 0
    )

    mastered = (
        await session.scalar(
            select(func.count(ReviewCard.id)).where(
                ReviewCard.user_id == user_id,
                ReviewCard.repetitions >= 3,
                ReviewCard.ease_factor >= 2.3,
            )
        )
        or 0
    )

    return {
        "total_cards": total_cards,
        "due_today": due_today,
        "mastered": mastered,
    }
