from fastapi import APIRouter, HTTPException
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.db.models import InterviewQuestion

router = APIRouter(tags=["interview"])


@router.get("/interview/questions")
async def get_questions(
    category: str | None = None, user_id: str = UserId, session: AsyncSession = DBSession
) -> list:
    stmt = select(InterviewQuestion)
    if category:
        stmt = stmt.where(InterviewQuestion.category == category)
    questions = list((await session.scalars(stmt)).all())
    return [
        {
            "id": q.id,
            "category": q.category,
            "question": q.question,
            "model_answer": q.model_answer,
            "difficulty": q.difficulty,
        }
        for q in questions
    ]


@router.get("/interview/questions/{id}")
async def get_question(id: str, user_id: str = UserId, session: AsyncSession = DBSession) -> dict:
    q = await session.get(InterviewQuestion, id)
    if not q:
        raise HTTPException(status_code=404, detail="Запитання не знайдено")
    return {
        "id": q.id,
        "category": q.category,
        "question": q.question,
        "model_answer": q.model_answer,
        "difficulty": q.difficulty,
    }


@router.post("/interview/questions/{id}/practice")
async def practice_question(
    id: str, user_id: str = UserId, session: AsyncSession = DBSession
) -> dict:
    q = await session.get(InterviewQuestion, id)
    if not q:
        raise HTTPException(status_code=404, detail="Запитання не знайдено")
    from app.db.models import UserActivity

    activity = UserActivity(
        user_id=user_id,
        activity_type="interview_practice",
        reference_id=id,
        duration_seconds=180,
    )
    session.add(activity)
    await session.commit()
    return {"status": "ok", "question_id": id}
