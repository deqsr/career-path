from fastapi import APIRouter, HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.deps import DBSession, UserId
from app.db.models import InterviewQuestion, UserActivity

router = APIRouter(tags=["interview"])


class PracticeRequest(BaseModel):
    duration_seconds: int = Field(default=120, ge=5, le=1800)
    self_rating: int = Field(default=2, ge=0, le=3)
    draft_answer: str | None = None


@router.get("/interview/questions")
async def get_questions(
    category: str | None = None,
    grade: str | None = None,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> list:
    stmt = select(InterviewQuestion)
    if category and category != "all":
        stmt = stmt.where(InterviewQuestion.category == category)
    if grade and grade != "all":
        stmt = stmt.where(InterviewQuestion.grade == grade)
    questions = list((await session.scalars(stmt)).all())
    return [
        {
            "id": q.id,
            "category": q.category,
            "question": q.question,
            "model_answer": q.model_answer,
            "difficulty": q.difficulty,
            "grade": getattr(q, "grade", None)
            or ("Junior" if q.difficulty <= 1 else "Strong Junior"),
            "company_type": getattr(q, "company_type", None) or "Fintech / Product SaaS",
            "key_points": getattr(q, "key_points", None) or [],
            "red_flags": getattr(q, "red_flags", None) or [],
            "star_example": getattr(q, "star_example", None),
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
        "grade": getattr(q, "grade", None)
        or ("Junior" if q.difficulty <= 1 else "Strong Junior"),
        "company_type": getattr(q, "company_type", None) or "Fintech / Product SaaS",
        "key_points": getattr(q, "key_points", None) or [],
        "red_flags": getattr(q, "red_flags", None) or [],
        "star_example": getattr(q, "star_example", None),
    }


@router.post("/interview/questions/{id}/practice")
async def practice_question(
    id: str,
    payload: PracticeRequest | None = None,
    user_id: str = UserId,
    session: AsyncSession = DBSession,
) -> dict:
    q = await session.get(InterviewQuestion, id)
    if not q:
        raise HTTPException(status_code=404, detail="Запитання не знайдено")

    duration = payload.duration_seconds if payload else 120
    rating = payload.self_rating if payload else 2
    draft = payload.draft_answer if payload else None

    activity = UserActivity(
        user_id=user_id,
        activity_type="interview_practice",
        reference_id=id,
        duration_seconds=duration,
        metadata_json={
            "self_rating": rating,
            "draft_answer": draft,
        },
    )
    session.add(activity)
    await session.commit()
    return {
        "status": "ok",
        "question_id": id,
        "self_rating": rating,
        "duration_seconds": duration,
    }
