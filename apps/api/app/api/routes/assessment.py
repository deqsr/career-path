from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import DiagnosticInput, QuizSubmissionInput
from app.api.schemas.assessment import (
    CanonicalQuizSubmit,
    RetentionQuizCreate,
    RetentionQuizSubmit,
)
from app.content.assessment_locales import localize_quiz_question
from app.core.config import get_settings
from app.core.security import current_user_id
from app.db.models import QuizAttempt, QuizQuestion, RoadmapNode
from app.db.session import get_session
from app.services.card_generator import sync_user_cards
from app.services.xp import award_xp

router = APIRouter(prefix="/assessment", tags=["assessment"])
canonical_router = APIRouter(prefix="/retention/quizzes", tags=["assessment"])


def _require_retention() -> None:
    if not get_settings().retention_enabled:
        raise HTTPException(status_code=503, detail={"code": "retention_not_enabled"})


@canonical_router.post("", status_code=201)
async def create_canonical_quiz(payload: RetentionQuizCreate,
                                user_id: str = Depends(current_user_id),
                                session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    from app.services.review_quiz import create_quiz

    return await create_quiz(session, user_id, payload)


@canonical_router.get("/{run_id}")
async def get_canonical_quiz(run_id: str, user_id: str = Depends(current_user_id),
                             session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    from app.services.review_quiz import quiz_snapshot

    return await quiz_snapshot(session, user_id, run_id)


@canonical_router.post("/{run_id}/submit")
async def post_canonical_quiz(run_id: str, payload: CanonicalQuizSubmit,
                              user_id: str = Depends(current_user_id),
                              session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    from app.services.review_quiz import submit_quiz

    return await submit_quiz(session, user_id, run_id, payload)


@router.post("/retention/modules/{module_id}/quiz")
async def create_retention_quiz(module_id: str, user_id: str = Depends(current_user_id),
                                 session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    from app.services.review_quiz import start_quiz

    return await start_quiz(session, user_id, module_id)


@router.get("/retention/quizzes/{run_id}")
async def get_retention_quiz(run_id: str, user_id: str = Depends(current_user_id),
                              session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    from app.services.review_quiz import quiz_snapshot

    return await quiz_snapshot(session, user_id, run_id)


@router.post("/retention/quizzes/{run_id}/submit")
async def post_retention_quiz(run_id: str, payload: RetentionQuizSubmit,
                               user_id: str = Depends(current_user_id),
                               session: AsyncSession = Depends(get_session)) -> dict:
    _require_retention()
    from app.services.review_quiz import submit_quiz

    return await submit_quiz(session, user_id, run_id, payload)


def serialize_question(question: QuizQuestion, locale: str | None = None) -> dict:
    display = {
        "id": question.id,
        "node_id": question.node_id,
        "prompt": question.prompt,
        "options": question.options,
    }
    return localize_quiz_question(display, question, locale) if locale is not None else display


@router.get("/diagnostic")
async def get_diagnostic(session: AsyncSession = Depends(get_session), locale: str | None = None) -> dict:
    questions = list((await session.scalars(select(QuizQuestion))).all())
    return {"questions": [serialize_question(question, locale) for question in questions]}


@router.post("/diagnostic")
async def submit_diagnostic(
    payload: DiagnosticInput,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    questions = {
        question.id: question for question in (await session.scalars(select(QuizQuestion))).all()
    }
    valid_answers = [answer for answer in payload.answers if answer.question_id in questions]
    if not valid_answers:
        raise HTTPException(status_code=422, detail="Не знайдено валідних відповідей")
    answers_by_node: dict[str, list[bool]] = {}
    serialized_answers: dict[str, int] = {}
    for answer in valid_answers:
        question = questions[answer.question_id]
        correct = answer.selected_index == question.correct_index
        answers_by_node.setdefault(question.node_id, []).append(correct)
        serialized_answers[answer.question_id] = answer.selected_index
    recommendations = []
    for node_id, values in answers_by_node.items():
        score = round(sum(values) / len(values) * 100)
        recommendations.append(
            {
                "node_id": node_id,
                "score": score,
                "action": "Повторіть фундамент і виконайте одну практику."
                if score < 80
                else "Переходьте до практичної задачі та поясніть рішення.",
            }
        )
        session.add(
            QuizAttempt(
                user_id=user_id, node_id=node_id, score=score / 100, answers=serialized_answers
            )
        )
    await session.commit()
    return {
        "recommendations": recommendations,
        "message": "Це початкова карта прогалин, а не вирок про здібності.",
    }


@router.get("/nodes/{node_id}/quiz")
async def get_node_quiz(node_id: str, session: AsyncSession = Depends(get_session),
                        locale: str | None = None) -> dict:
    if not await session.get(RoadmapNode, node_id):
        raise HTTPException(status_code=404, detail="Модуль не знайдено")
    questions = list(
        (
            await session.scalars(
                select(QuizQuestion)
                .where(QuizQuestion.node_id == node_id)
                .order_by(QuizQuestion.id)
            )
        ).all()
    )
    return {"questions": [serialize_question(question) for question in questions]}


@router.post("/nodes/{node_id}/quiz")
async def submit_node_quiz(
    node_id: str,
    payload: QuizSubmissionInput,
    user_id: str = Depends(current_user_id),
    session: AsyncSession = Depends(get_session),
) -> dict:
    if get_settings().retention_enabled:
        raise HTTPException(status_code=409, detail={"code": "legacy_quiz_unavailable"})
    if not await session.get(RoadmapNode, node_id):
        raise HTTPException(status_code=404, detail="Модуль не знайдено")
    questions = {
        question.id: question
        for question in (
            await session.scalars(select(QuizQuestion).where(QuizQuestion.node_id == node_id))
        ).all()
    }
    answers = [answer for answer in payload.answers if answer.question_id in questions]
    if not answers:
        raise HTTPException(status_code=422, detail="Відповіді не належать цьому модулю")
    serialized_answers = {answer.question_id: answer.selected_index for answer in answers}
    correct = sum(
        answer.selected_index == questions[answer.question_id].correct_index for answer in answers
    )
    score = correct / len(answers)
    session.add(
        QuizAttempt(
            user_id=user_id,
            node_id=node_id,
            score=score,
            answers=serialized_answers,
        )
    )

    xp_earned = 0
    if correct > 0:
        xp_earned = correct * 15
        await award_xp(
            session=session,
            user_id=user_id,
            amount=xp_earned,
            reason=f"Квіз модуля {node_id}: {correct} правильних відповідей",
            source_type="quiz",
            source_id=node_id,
        )

    # Sync memory cards for attempted quiz questions
    if not get_settings().retention_enabled:
        await sync_user_cards(session=session, user_id=user_id)

    await session.commit()

    return {
        "score": round(score * 100),
        "answered": len(answers),
        "feedback": [
            {
                "question_id": answer.question_id,
                "correct": answer.selected_index == questions[answer.question_id].correct_index,
                "explanation": questions[answer.question_id].explanation,
            }
            for answer in answers
        ],
        "next_step": "Закріпіть пояснення своїми словами у нотатці й поверніться до практики."
        if score < 0.8
        else "Добре. Тепер застосуйте це в практичній задачі без підказок.",
    }
