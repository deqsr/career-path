from datetime import datetime

from fastapi import APIRouter, HTTPException
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import load_only

from app.api.deps import DBSession, UserId
from app.api.schemas.profile import (
    EvaluationDetail,
    EvaluationSummary,
    GenerateEvaluationInput,
    ProfileResponse,
    StudentStats,
)
from app.core.config import get_settings
from app.db.models import (
    LearningTask,
    Lesson,
    StudentEvaluation,
    User,
    UserLessonProgress,
    UserTaskProgress,
)
from app.services.analytics import calculate_readiness
from app.services.profile_report import (
    NO_DATA,
    coaching_action_narrative,
    coaching_metadata,
    coaching_question,
    pick_profile_focus,
    recent_evidence,
)

router = APIRouter(prefix="/profile", tags=["profile"])

VERIFIED_REPORT_TITLE = "Звіт за перевіреними спробами"
LEGACY_TITLE = "Архівний звіт про прогрес"
LEGACY_LABEL = "Історичний прогрес, не доказ знань"
LEGACY_SUMMARY = (
    "Цей звіт створено до доказових оцінок. Його збережено в історії, "
    "але попередні оцінки та висновки не є перевіреними доказами знань."
)


def _is_verified_format(ev: StudentEvaluation) -> bool:
    return ev.version_title == VERIFIED_REPORT_TITLE and (
        (ev.evaluator_type == "rules" and ev.evaluator_name == "За перевіреними даними")
        or (ev.evaluator_type == "hybrid" and ev.evaluator_name in ("Докази + AI-питання", "Докази + AI-план"))
    )


@router.get("", response_model=ProfileResponse)
async def get_profile(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> ProfileResponse:
    # 1. Fetch user
    user = await session.get(User, user_id)
    if not user:
        raise HTTPException(status_code=404, detail="Користувача не знайдено")

    # 2. Compute stats
    total_tasks = await session.scalar(select(func.count(LearningTask.id))) or 1
    completed_tasks = (
        await session.scalar(
            select(func.count(UserTaskProgress.id)).where(
                UserTaskProgress.user_id == user_id,
                UserTaskProgress.status == "completed",
            )
        )
        or 0
    )

    total_lessons = await session.scalar(select(func.count(Lesson.id))) or 1
    completed_lessons = (
        await session.scalar(
            select(func.count(UserLessonProgress.id)).where(
                UserLessonProgress.user_id == user_id,
                UserLessonProgress.is_completed == True,  # noqa: E712
            )
        )
        or 0
    )

    readiness = None
    if not get_settings().retention_enabled:
        readiness = await calculate_readiness(user_id, session)

    stats = StudentStats(
        completed_tasks_count=completed_tasks,
        total_tasks_count=total_tasks,
        completed_lessons_count=completed_lessons,
        total_lessons_count=total_lessons,
        readiness_percent=readiness["overall_percent"] if readiness is not None else None,
        xp=user.xp,
        level=user.level,
    )

    # 3. Fetch evaluations from DB
    eval_stmt = (
        select(StudentEvaluation).options(load_only(
            StudentEvaluation.id, StudentEvaluation.version_title, StudentEvaluation.evaluator_name,
            StudentEvaluation.evaluator_type, StudentEvaluation.overall_score,
            StudentEvaluation.current_level_label, StudentEvaluation.created_at, raiseload=True,
        ))
        .where(StudentEvaluation.user_id == user_id, StudentEvaluation.id != f"eval-{user_id[:8]}-baseline")
        .order_by(StudentEvaluation.created_at.desc())
    )
    evaluations = list((await session.scalars(eval_stmt)).all())

    latest_id = next((ev.id for ev in evaluations if _is_verified_format(ev)), None)
    latest = await session.scalar(select(StudentEvaluation).where(
        StudentEvaluation.id == latest_id, StudentEvaluation.user_id == user_id,
    )) if latest_id is not None else None
    latest_evaluation = _detail(latest) if latest else None

    history = [
        EvaluationSummary(
            id=e.id,
            version_title=e.version_title if _is_verified_format(e) else LEGACY_TITLE,
            evaluator_name=e.evaluator_name if _is_verified_format(e) else LEGACY_TITLE,
            evaluator_type=e.evaluator_type if _is_verified_format(e) else "legacy_progress",
            overall_score=e.overall_score if _is_verified_format(e) and e.current_level_label != NO_DATA else None,
            current_level_label=e.current_level_label if _is_verified_format(e) else LEGACY_LABEL,
            created_at=e.created_at or datetime.utcnow(),
        )
        for e in evaluations
    ]

    return ProfileResponse(
        user_id=user.id,
        email=user.email,
        level=user.level,
        xp=user.xp,
        stats=stats,
        latest_evaluation=latest_evaluation,
        evaluations_history=history,
    )


@router.get("/evaluation-preview")
async def preview_evaluation(
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    """A read-only snapshot of the bounded metadata eligible for optional AI coaching."""
    enabled = get_settings().retention_enabled
    evidence = await recent_evidence(session, user_id) if enabled else []
    focus = pick_profile_focus(evidence)
    return {
        "retention_enabled": enabled,
        "evidence_count": len(evidence),
        "coaching_metadata": coaching_metadata(focus) if focus else None,
        "snapshot": True,  # A future generation independently reads then-current evidence.
    }


@router.get("/evaluations/{evaluation_id}", response_model=EvaluationDetail)
async def get_evaluation_by_id(
    evaluation_id: str,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> EvaluationDetail:
    ev = await session.get(StudentEvaluation, evaluation_id)
    if not ev or ev.user_id != user_id or ev.id == f"eval-{user_id[:8]}-baseline":
        raise HTTPException(status_code=404, detail="Звіт не знайдено")

    return _detail(ev)


def _detail(ev: StudentEvaluation) -> EvaluationDetail:
    if not _is_verified_format(ev):
        # Keep the row, ownership, date and history access, but do not expose
        # heuristic completion scores or old inferred mastery as evidence.
        return EvaluationDetail(
            id=ev.id, user_id=ev.user_id, evaluator_type="legacy_progress",
            evaluator_name=LEGACY_TITLE, version_title=LEGACY_TITLE,
            overall_score=None, current_level_label=LEGACY_LABEL,
            summary=LEGACY_SUMMARY, created_at=ev.created_at or datetime.utcnow(),
        )
    return EvaluationDetail(
        id=ev.id,
        user_id=ev.user_id,
        evaluator_type=ev.evaluator_type,
        evaluator_name=ev.evaluator_name,
        version_title=ev.version_title,
        overall_score=None if ev.current_level_label == NO_DATA else ev.overall_score,
        current_level_label=ev.current_level_label,
        summary=ev.summary,
        radar_competencies=ev.radar_competencies or [],
        strengths=ev.strengths or [],
        bottlenecks=ev.bottlenecks or [],
        theory_mastery=ev.theory_mastery or {},
        action_plan=ev.action_plan or [],
        full_report_markdown=ev.full_report_markdown,
        created_at=ev.created_at or datetime.utcnow(),
    )


@router.post("/evaluations/generate", response_model=EvaluationDetail)
async def generate_evaluation(
    payload: GenerateEvaluationInput,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> EvaluationDetail:
    settings = get_settings()
    evidence = await recent_evidence(session, user_id) if settings.retention_enabled else []
    focus = pick_profile_focus(evidence)
    question = None
    narrative = None
    if focus and payload.ai_connection:
        if payload.ai_report_kind == "action_narrative":
            narrative = await coaching_action_narrative(focus, payload.ai_connection, settings)
            question = narrative[0] if narrative else None
        else:
            question = await coaching_question(focus, payload.ai_connection, settings)
    correct = sum(e.status == "correct" for e in evidence)
    label = "Точність останніх відповідей" if evidence else NO_DATA
    summary = (f"{correct} із {len(evidence)} останніх самостійних відповідей правильні. "
               "Це зріз практики, а не оцінка готовності до роботи." if evidence
               else "Поки немає самостійних оцінених відповідей у повторенні. "
                    "Завершені уроки та підказки не є доказом знань.")
    if not settings.retention_enabled:
        summary = "Доказове повторення не ввімкнено. За самими уроками й задачами оцінку знань не виставляємо."
    action = (f"Перевірте тему «{focus.topic}» на новому прикладі: "
              "спочатку передбачте результат, потім звірте його з виконанням." if focus
              else "Дайте першу відповідь без підказки під час доказового повторення.")
    if not settings.retention_enabled:
        action = "Коли доказове повторення стане доступним, перевірте одну тему без підказки."
    report = [summary, "Наступний крок: " + (question or action)]
    action_plan = [{"step": 1, "title": "Наступна перевірка", "desc": question or action}]
    if narrative:
        report.append("Потім перевірте прогноз: " + narrative[1])
        action_plan.append({"step": 2, "title": "Перевірка прогнозу", "desc": narrative[1]})
    if focus:
        report.append("Підстава для наступного кроку: " + focus.citation())
    if evidence:
        report.append("Перевірені спроби:\n" + "\n".join("- " + e.citation() for e in evidence))
    if payload.focus_notes:
        report.append("Ваш коментар (не використано як доказ): " + payload.focus_notes)
    evaluation = StudentEvaluation(
        user_id=user_id, evaluator_type="hybrid" if question else "rules",
        evaluator_name="Докази + AI-план" if narrative else ("Докази + AI-питання" if question else "За перевіреними даними"),
        version_title=VERIFIED_REPORT_TITLE,
        # The legacy, non-null database column is never exposed as a measured zero for no data.
        overall_score=round(10 * correct / len(evidence), 1) if evidence else 0,
        current_level_label=label, summary=summary, radar_competencies=[],
        strengths=[{"title": e.topic, "desc": "Правильна самостійна відповідь.",
                    "evidence": e.citation()} for e in evidence if e.status == "correct"][:3],
        bottlenecks=[{"title": e.topic, "desc": e.citation(), "remedy": "Спробуйте новий приклад без підказки."}
                     for e in evidence if e.status != "correct"][:3],
        theory_mastery={}, action_plan=action_plan,
        full_report_markdown="\n\n".join(report),
    )
    session.add(evaluation)
    await session.commit()
    await session.refresh(evaluation)
    return _detail(evaluation)
