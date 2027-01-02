"""Regression: persisted UTC completions must survive SQLite datetime loading."""

from datetime import UTC, datetime, timedelta, timezone

import pytest
from sqlalchemy import event, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes.reinforcement import _utc, get_available_reinforcement
from app.db.base import Base
from app.db.models import LearningTask, ReinforcementTask, RoadmapNode, UserReinforcementProgress


def test_utc_normalization_preserves_aware_instants():
    utc = datetime(2027, 1, 2, 12, 0, tzinfo=UTC)
    offset = timezone(timedelta(hours=5, minutes=30))
    assert _utc(utc.replace(tzinfo=None)) == utc
    assert _utc(utc.astimezone(offset)) == utc
    assert _utc(utc.astimezone(offset)).tzinfo is UTC


@pytest.mark.asyncio
async def test_fresh_sqlite_reader_lists_owner_cooldown_without_writes():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add(RoadmapNode(id="first", title="First", summary="", sequence=1,
                               estimated_hours=1, prerequisites=[], market_relevance=""))
            db.add(LearningTask(id="normal", node_id="first", title="Normal", brief="",
                                task_kind="code", estimated_minutes=5, sequence=1))
            db.add(ReinforcementTask(id="review", node_id="first", title="Review", prompt="Prompt",
                                     task_kind="analysis", bonus_xp=10, cooldown_days=7))
            now = datetime.now(UTC)
            db.add_all([
                UserReinforcementProgress(user_id="owner", reinforcement_task_id="review",
                                          completed_at=now - timedelta(days=6, hours=11, minutes=30)),
                UserReinforcementProgress(user_id="other", reinforcement_task_id="review",
                                          completed_at=now - timedelta(days=8)),
            ])
            await db.commit()
        async with sessions() as db:
            stored = list((await db.scalars(select(UserReinforcementProgress))).all())
            assert len(stored) == 2 and all(row.completed_at.tzinfo is None for row in stored)
            statements = []

            def record(_connection, _cursor, statement, _params, _context, _many):
                statements.append(statement.lstrip().lower())

            event.listen(engine.sync_engine, "before_cursor_execute", record)
            try:
                owner = await get_available_reinforcement(user_id="owner", session=db)
                other = await get_available_reinforcement(user_id="other", session=db)
            finally:
                event.remove(engine.sync_engine, "before_cursor_execute", record)
            assert len(owner) == len(other) == 1
            assert owner[0]["is_completed_once"] and other[0]["is_completed_once"]
            assert not owner[0]["is_available"] and owner[0]["cooldown_remaining_hours"] == 12
            assert other[0]["is_available"] and other[0]["cooldown_remaining_hours"] == 0
            assert statements and all(statement.startswith("select ") for statement in statements)
            assert not db.dirty and not db.new and not db.deleted
    finally:
        await engine.dispose()
