from datetime import UTC, datetime, timedelta

from fastapi import APIRouter, Header, HTTPException, Query
from sqlalchemy import case, func, select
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
from app.api.schemas.retention import (
    AttemptCreate,
    DailySessionCreate,
    DisputeInput,
    DraftUpdate,
    EffortInput,
    PracticeRunInput,
    PracticeSessionCreate,
    ReevaluateInput,
    SelfCheckInput,
    SessionAction,
)
from app.core.config import get_settings
from app.db.models import ReviewCard, ReviewLog, UserActivity
from app.services.card_generator import sync_user_cards
from app.services.gap_practice import recommend_gap_practice
from app.services.gap_self_check import (
    GapSelfCheckRequest,
    generate_gap_self_check,
    preview_gap_self_check,
)
from app.services.review_session import (
    change_session,
    dispute_attempt,
    recheck_code_attempt,
    reevaluate_attempt,
    retention_home,
    run_code_for_step,
    save_draft,
    self_check_attempt,
    set_attempt_effort,
    snapshot,
    start_daily,
    start_practice,
    submit_attempt,
)
from app.services.review_session import (
    feedback as retention_feedback,
)
from app.services.spaced_repetition import calculate_schedule
from app.services.xp import award_xp

router = APIRouter(tags=["review"])


def _require_retention() -> None:
    if not get_settings().retention_enabled:
        raise HTTPException(status_code=503, detail={"code": "retention_not_enabled", "retryable": False})


@router.get("/retention/gap-practice")
async def get_gap_practice(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Preview targeted independent practice without starting a session."""
    return await recommend_gap_practice(session, user_id)


@router.get("/retention/practice-formats")
async def get_practice_formats(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    """Preview formats of available authored examples; no session is started."""
    _require_retention()
    from app.services.practice_format_preview import practice_formats

    return await practice_formats(session, user_id)


@router.get("/retention/gap-self-check/{objective_id}/preview")
async def get_gap_self_check_preview(objective_id: str, locale: str = Query("uk", pattern="^(en|uk)$"),
                                     user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await preview_gap_self_check(session, user_id, objective_id, locale)


@router.post("/retention/gap-self-check/{objective_id}/generate")
async def post_gap_self_check(objective_id: str, payload: GapSelfCheckRequest,
                              user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    from app.core.rate_limit import enforce_rate_limit

    enforce_rate_limit(f"gap-self-check:{user_id}", maximum=4, window_seconds=60)
    return await generate_gap_self_check(session, user_id, objective_id, payload)


@router.get("/retention/home")
async def get_retention_home(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await retention_home(session, user_id)


@router.get("/retention/metrics")
async def get_retention_metrics(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    from app.services.review_metrics import retention_metrics

    return await retention_metrics(session, user_id)


@router.post("/retention/sessions")
async def create_retention_session(payload: DailySessionCreate | PracticeSessionCreate,
                                   user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    if isinstance(payload, DailySessionCreate):
        result, created = await start_daily(session, user_id, payload.budget_seconds)
    else:
        result, created = await start_practice(session, user_id, payload)
    from fastapi.responses import JSONResponse

    return JSONResponse(result, status_code=201 if created else 200)


@router.get("/retention/sessions/{session_id}")
async def get_retention_session(session_id: str, user_id: str = UserId,
                                session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await snapshot(session, user_id, session_id)


@router.patch("/retention/sessions/{session_id}")
async def patch_retention_session(session_id: str, payload: SessionAction,
                                  user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await change_session(session, user_id, session_id, payload.action, payload.expected_version)


@router.patch("/retention/sessions/{session_id}/steps/{step_id}/draft")
async def patch_retention_draft(session_id: str, step_id: str, payload: DraftUpdate,
                                user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await save_draft(session, user_id, session_id, step_id, payload)


@router.post("/retention/sessions/{session_id}/steps/{step_id}/attempts")
async def create_retention_attempt(session_id: str, step_id: str, payload: AttemptCreate,
                                   idempotency_key: str = Header(alias="Idempotency-Key"),
                                   user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await submit_attempt(session, user_id, session_id, step_id, idempotency_key, payload)


@router.post("/retention/sessions/{session_id}/steps/{step_id}/run")
async def run_retention_code(session_id: str, step_id: str, payload: PracticeRunInput,
                             user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await run_code_for_step(session, user_id, session_id, step_id, payload)


@router.get("/retention/attempts/{attempt_id}/feedback")
async def get_retention_feedback(attempt_id: str, user_id: str = UserId,
                                 session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await retention_feedback(session, user_id, attempt_id)


@router.post("/retention/attempts/{attempt_id}/effort")
async def post_retention_effort(attempt_id: str, payload: EffortInput,
                                user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await set_attempt_effort(session, user_id, attempt_id, payload)


@router.post("/retention/attempts/{attempt_id}/recheck")
async def post_retention_code_recheck(attempt_id: str, user_id: str = UserId,
                                      session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await recheck_code_attempt(session, user_id, attempt_id)


@router.post("/retention/attempts/{attempt_id}/self-check")
async def post_retention_self_check(attempt_id: str, payload: SelfCheckInput,
                                    user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await self_check_attempt(session, user_id, attempt_id, payload)


@router.post("/retention/attempts/{attempt_id}/dispute")
async def post_retention_dispute(attempt_id: str, payload: DisputeInput,
                                 user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await dispute_attempt(session, user_id, attempt_id, payload)


@router.post("/retention/attempts/{attempt_id}/reevaluate")
async def post_retention_reevaluate(attempt_id: str, payload: ReevaluateInput,
                                    user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    return await reevaluate_attempt(session, user_id, attempt_id, payload)


@router.get("/retention/budget-recommendation")
async def get_budget_recommendation(user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    _require_retention()
    from app.services.adaptive_pace import recommend_budget

    return await recommend_budget(session, user_id)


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
    if get_settings().retention_enabled:
        from app.db.models import ReviewState
        from app.services.review_catalog import enrol_user

        new_count = await enrol_user(session, user_id)
        total = await session.scalar(
            select(func.count(ReviewState.id)).where(ReviewState.user_id == user_id)
        ) or 0
        await session.commit()
        return ReviewSyncOut(new_cards_created=new_count, total_cards=total)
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
    if get_settings().retention_enabled:
        raise HTTPException(status_code=409, detail="use_new_attempt_flow")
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
