from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, HTTPException, Query
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.api.schemas.learning import (
    ReviewCardOut,
    ReviewSessionResponse,
    ReviewStatsOut,
    ReviewSubmitInput,
    ReviewSubmitResult,
    ReviewSyncOut,
)
from app.db.models import LearningTask, QuizQuestion, ReviewCard, ReviewLog, UserActivity
from app.services.card_generator import sanitize_legacy_cards, sync_user_cards
from app.services.spaced_repetition import calculate_schedule
from app.services.xp import award_xp
from sqlalchemy import case, func, select

router = APIRouter(tags=["review"])


def _format_card_dict(card: ReviewCard) -> dict:
    prompt = card.prompt or ""
    model_answer = card.model_answer or ""
    explanation = card.explanation or ""
    source_type = card.card_kind or "theory"

    # Fallback for un-migrated legacy cards
    if not prompt.strip() or prompt.startswith("Повторення матеріалу: #"):
        clean_title = card.source_id.replace("task-", "").replace("py-", "").replace("-", " ").title()
        prompt = f"Практичний виклик: {clean_title}"
        model_answer = "Відтворіть ключовий розв'язок задачі"

    return {
        "id": card.id,
        "card_kind": card.card_kind or "theory",
        "challenge_type": card.challenge_type or ("concept" if card.card_kind == "theory" else None),
        "source_id": card.source_id,
        "node_id": card.node_id,
        "prompt": prompt,
        "model_answer": model_answer,
        "explanation": explanation,
        "options": card.options,
        "key_points": card.key_points,
        "code_starter": card.code_starter,
        "code_test": card.code_test,
        "ease_factor": card.ease_factor,
        "interval_days": card.interval_days,
        "repetitions": card.repetitions,
        "lapses": card.lapses or 0,
        "due_at": card.due_at,
        "last_reviewed_at": card.last_reviewed_at,
        # Legacy frontend compatibility fields
        "source_type": source_type,
        "summary": explanation or model_answer or "",
    }


@router.get("/review/session", response_model=ReviewSessionResponse)
async def get_review_session(
    node_id: str | None = Query(None, description="Filter by node/module ID"),
    card_kind: str | None = Query(None, description="Filter by card kind"),
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> ReviewSessionResponse:
    """Returns active spaced repetition cards due for review ordered by cognitive hierarchy:
    Theory concepts first -> Diagnostic quizzes -> Interview scenarios -> Practice challenges last.
    """
    now = datetime.now(UTC)

    # Sanitize any legacy cards
    await sanitize_legacy_cards(session)

    # First trigger card sync if user has 0 cards
    total_count = await session.scalar(
        select(func.count(ReviewCard.id)).where(ReviewCard.user_id == user_id)
    )
    if total_count == 0:
        await sync_user_cards(session, user_id)

    query = select(ReviewCard).where(
        ReviewCard.user_id == user_id,
        ReviewCard.due_at <= now,
    )
    if node_id:
        query = query.where(ReviewCard.node_id == node_id)
    if card_kind and card_kind != "all":
        query = query.where(ReviewCard.card_kind == card_kind)

    # Cognitive hierarchy: Theory -> Quiz -> Interview -> Practice
    kind_priority = case(
        (ReviewCard.card_kind == "theory", 1),
        (ReviewCard.card_kind == "quiz", 2),
        (ReviewCard.card_kind == "interview", 3),
        (ReviewCard.card_kind == "micro_task", 4),
        (ReviewCard.card_kind == "practice", 5),
        (ReviewCard.card_kind == "task", 5),
        else_=6,
    )
    query = query.order_by(kind_priority, ReviewCard.due_at)
    cards = list((await session.scalars(query)).all())

    card_items = [ReviewCardOut(**_format_card_dict(c)) for c in cards]
    return ReviewSessionResponse(
        cards=card_items,
        total_due=len(card_items),
        in_session_relearning=0,
    )


@router.get("/review/today")
async def get_today_reviews(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> list[dict]:
    """Backwards-compatible endpoint returning cards due for review."""
    now = datetime.now(UTC)

    await sanitize_legacy_cards(session)

    # Trigger sync if empty
    total_count = await session.scalar(
        select(func.count(ReviewCard.id)).where(ReviewCard.user_id == user_id)
    )
    if total_count == 0:
        await sync_user_cards(session, user_id)

    kind_priority = case(
        (ReviewCard.card_kind == "theory", 1),
        (ReviewCard.card_kind == "quiz", 2),
        (ReviewCard.card_kind == "interview", 3),
        (ReviewCard.card_kind == "micro_task", 4),
        (ReviewCard.card_kind == "practice", 5),
        (ReviewCard.card_kind == "task", 5),
        else_=6,
    )
    cards = list(
        (
            await session.scalars(
                select(ReviewCard)
                .where(ReviewCard.user_id == user_id, ReviewCard.due_at <= now)
                .order_by(kind_priority, ReviewCard.due_at)
            )
        ).all()
    )

    return [_format_card_dict(c) for c in cards]


@router.post("/review/sync", response_model=ReviewSyncOut)
async def sync_reviews(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> ReviewSyncOut:
    """Synchronizes review cards from completed lessons, quizzes, and tasks."""
    new_count = await sync_user_cards(session, user_id)
    total = await session.scalar(
        select(func.count(ReviewCard.id)).where(ReviewCard.user_id == user_id)
    ) or 0
    return ReviewSyncOut(new_cards_created=new_count, total_cards=total)


@router.post("/review/submit", response_model=ReviewSubmitResult)
async def submit_review(
    payload: ReviewSubmitInput,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> ReviewSubmitResult:
    """Processes 4-tier cognitive rating (Again=1, Hard=2, Good=3, Easy=4) or legacy 0-5."""
    card = await session.get(ReviewCard, payload.card_id)
    if not card or card.user_id != user_id:
        raise HTTPException(status_code=404, detail="Картку не знайдено")

    # Map legacy quality (0-5) to 4-tier rating if quality was provided
    if payload.quality is not None and payload.rating == 3:
        if payload.quality < 2:
            rating = 1
        elif payload.quality == 2:
            rating = 2
        elif payload.quality in (3, 4):
            rating = 3
        else:
            rating = 4
    else:
        rating = payload.rating

    # Count recent in-session failures in the last 12 hours
    cutoff = datetime.now(UTC) - timedelta(hours=12)
    session_failures = (
        await session.scalar(
            select(func.count(ReviewLog.id)).where(
                ReviewLog.card_id == card.id,
                ReviewLog.user_id == user_id,
                ReviewLog.rating == 1,
                ReviewLog.created_at >= cutoff,
            )
        )
        or 0
    )

    old_interval = card.interval_days
    schedule = calculate_schedule(
        rating=rating,
        ease_factor=card.ease_factor,
        interval_days=card.interval_days,
        repetitions=card.repetitions,
        lapses=card.lapses or 0,
        session_failures=session_failures,
    )

    card.ease_factor = schedule.ease_factor
    card.interval_days = schedule.interval_days
    card.repetitions = schedule.repetitions
    card.lapses = schedule.lapses
    card.due_at = schedule.due_at
    card.last_reviewed_at = datetime.now(UTC)

    # Persist audit record in ReviewLog
    log = ReviewLog(
        user_id=user_id,
        card_id=card.id,
        rating=rating,
        old_interval_days=old_interval,
        new_interval_days=schedule.interval_days,
        review_duration_seconds=payload.duration_seconds or 0,
    )
    session.add(log)

    # Log user review activity
    activity = UserActivity(
        user_id=user_id,
        activity_type="review_session",
        reference_id=card.source_id,
        duration_seconds=max(30, payload.duration_seconds or 30),
    )
    session.add(activity)

    # Award XP only on successful recall or initial attempt (prevent spam farming)
    xp_awarded = 10 if rating >= 2 else 0
    if xp_awarded > 0:
        await award_xp(
            session=session,
            user_id=user_id,
            amount=xp_awarded,
            reason="Інтервальне повторення картки знань",
            source_type="review",
            source_id=card.id,
        )

    await session.commit()

    return ReviewSubmitResult(
        status="ok",
        card_id=card.id,
        interval_days=card.interval_days,
        next_review=card.due_at,
        repetitions=card.repetitions,
        relearn_in_session=schedule.relearn_in_session,
        xp_awarded=xp_awarded,
    )


@router.get("/review/stats", response_model=ReviewStatsOut)
async def review_stats(user_id: str = UserId, session: AsyncSession = DBSession) -> ReviewStatsOut:
    """Returns detailed spaced repetition and retention analytics."""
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

    # Retention rate from ReviewLog (successful reviews / total reviews)
    total_reviews = await session.scalar(
        select(func.count(ReviewLog.id)).where(ReviewLog.user_id == user_id)
    ) or 0

    successful_reviews = await session.scalar(
        select(func.count(ReviewLog.id)).where(
            ReviewLog.user_id == user_id,
            ReviewLog.rating >= 2,
        )
    ) or 0

    retention_rate = round((successful_reviews / total_reviews * 100), 1) if total_reviews > 0 else 100.0

    # Cards grouped by kind
    kind_counts = dict(
        (
            await session.execute(
                select(ReviewCard.card_kind, func.count(ReviewCard.id))
                .where(ReviewCard.user_id == user_id)
                .group_by(ReviewCard.card_kind)
            )
        ).all()
    )

    return ReviewStatsOut(
        total_cards=total_cards,
        due_today=due_today,
        mastered=mastered,
        retention_rate=retention_rate,
        cards_by_kind={str(k or "theory"): v for k, v in kind_counts.items()},
    )
