"""A repeated lesson completion receipt never adds duplicate completion XP."""

from types import SimpleNamespace

import pytest
from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes import lessons
from app.core import config
from app.db.base import Base
from app.db.models import Lesson, RoadmapNode, User, UserActivity, UserLessonProgress, XPTransaction


@pytest.mark.asyncio
@pytest.mark.parametrize("preexisting", [False, True])
async def test_repeat_completion_preserves_first_award_and_accepts_step_data(monkeypatch, preexisting):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    syncs = []

    async def sync(session, user_id):
        syncs.append(user_id)

    monkeypatch.setattr(lessons, "sync_user_cards", sync)
    monkeypatch.setattr(config, "get_settings", lambda: SimpleNamespace(retention_enabled=False))
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as session:
            session.add(User(id="owner", email="fixture@example.test", password_hash="fixture"))
            session.add(RoadmapNode(id="node", title="Node", summary="Fixture", sequence=1,
                                    estimated_hours=1, market_relevance="Fixture"))
            session.add(Lesson(id="lesson", node_id="node", title="Lesson", outcome="Fixture",
                               content_markdown="Fixture", sequence=1))
            if preexisting:
                session.add(UserLessonProgress(user_id="owner", lesson_id="lesson", is_completed=False,
                                               step_data={"code": "draft"}))
            await session.commit()
        async with sessions() as session:
            first = await lessons.complete_lesson("lesson", lessons.StepProgressPayload(step_data={"code": "old"}),
                                                  "owner", session)
            p = await session.scalar(select(UserLessonProgress).where(UserLessonProgress.user_id == "owner"))
            original_time = p.completed_at
        async with sessions() as session:
            second = await lessons.complete_lesson("lesson", lessons.StepProgressPayload(step_data={"code": ""}),
                                                   "owner", session)
            p = await session.scalar(select(UserLessonProgress).where(UserLessonProgress.user_id == "owner"))
            third = await lessons.complete_lesson("lesson", None, "owner", session)
            assert first == second == third == {"status": "ok", "is_completed": True}
            assert p.completed_at == original_time
            assert p.step_data == {"code": ""}
            assert (await session.get(User, "owner")).xp == 25
            assert await session.scalar(select(func.count(XPTransaction.id))) == 1
            assert await session.scalar(select(func.count(UserActivity.id))) == 1
            assert syncs == ["owner", "owner", "owner"]
    finally:
        await engine.dispose()
