from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.schemas import DiagnosticInput
from app.core.security import current_user_id
from app.db.models import QuizAttempt, QuizQuestion
from app.db.session import get_session

router = APIRouter(prefix="/assessment", tags=["assessment"])


@router.get("/diagnostic")
async def get_diagnostic(session: AsyncSession = Depends(get_session)) -> dict:
    questions = list((await session.scalars(select(QuizQuestion))).all())
    return {
        "questions": [
            {
                "id": question.id,
                "node_id": question.node_id,
                "prompt": question.prompt,
                "options": question.options,
            }
            for question in questions
        ]
    }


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
