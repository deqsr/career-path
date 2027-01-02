"""Keep the measured reinforcement contract while batching its SQL reads."""

from contextlib import asynccontextmanager
from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import event, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes.reinforcement import get_available_reinforcement
from app.db.base import Base
from app.db.models import (
    LearningTask,
    ReinforcementTask,
    RoadmapNode,
    UserReinforcementProgress,
    UserTaskProgress,
)


@asynccontextmanager
async def _fixture(with_progress: bool):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            # Reverse insertion order so module sequence, not insertion, determines grouping.
            db.add_all([
                RoadmapNode(id="empty", title="Empty", summary="", sequence=3,
                            estimated_hours=1, prerequisites=[], market_relevance=""),
                RoadmapNode(id="second", title="Second", summary="", sequence=2,
                            estimated_hours=1, prerequisites=["first"], market_relevance=""),
                RoadmapNode(id="first", title="First", summary="", sequence=1,
                            estimated_hours=1, prerequisites=[], market_relevance=""),
            ])
            db.add_all([
                LearningTask(id="normal-first", node_id="first", title="First normal", brief="",
                             task_kind="code", estimated_minutes=5, sequence=1),
                LearningTask(id="normal-second", node_id="second", title="Second normal", brief="",
                             task_kind="code", estimated_minutes=5, sequence=1),
            ])
            # The second module is eligible for the owner only. An unrelated user's
            # completed task and the other account's in-progress task must not leak.
            db.add_all([
                UserTaskProgress(user_id="owner", task_id="normal-second", status="completed"),
                UserTaskProgress(user_id="other", task_id="normal-second", status="in_progress"),
                UserTaskProgress(user_id="foreign", task_id="normal-first", status="completed"),
            ])
            for task_id, node_id, cooldown in [
                ("zero", "first", 0), ("active", "first", 7),
                ("expired", "second", 7), ("excluded", "empty", 7),
            ]:
                db.add(ReinforcementTask(
                    id=task_id, node_id=node_id, title=task_id, prompt=f"Prompt {task_id}",
                    task_kind="analysis", starter_code=None, solution_criteria=["criterion"],
                    bonus_xp=30, cooldown_days=cooldown,
                ))
            if with_progress:
                now = datetime.now(UTC)
                db.add_all([
                    UserReinforcementProgress(
                        user_id="owner", reinforcement_task_id="active",
                        completed_at=now - timedelta(days=6, hours=11, minutes=30),
                    ),
                    UserReinforcementProgress(
                        user_id="owner", reinforcement_task_id="zero",
                        completed_at=now - timedelta(hours=1),
                    ),
                    UserReinforcementProgress(
                        user_id="owner", reinforcement_task_id="expired",
                        completed_at=now - timedelta(days=8),
                    ),
                    UserReinforcementProgress(
                        user_id="other", reinforcement_task_id="active",
                        completed_at=now - timedelta(days=8),
                    ),
                    UserReinforcementProgress(
                        user_id="other", reinforcement_task_id="expired",
                        completed_at=now - timedelta(days=6, hours=5, minutes=30),
                    ),
                ])
            await db.commit()

        # Read through a fresh session so SQLite timestamps must deserialize,
        # rather than retaining timezone-aware seed objects in the identity map.
        async with sessions() as db:
            # Within each node the current route deliberately has no ORDER BY.
            # Record the same per-node read order independently of the measured route.
            order = []
            for node_id in ("first", "second"):
                tasks = (await db.scalars(
                    select(ReinforcementTask).where(ReinforcementTask.node_id == node_id),
                )).all()
                order.extend(task.id for task in tasks)
            assert set(order) == {"zero", "active", "expired"}
            # Do not replace or normalize SQLite's actual persisted timestamps.
            yield db, engine, order
    finally:
        await engine.dispose()


def _expected(order, account: str, with_progress: bool) -> list[dict]:
    fixtures = {
        "zero": ("first", "First", 0),
        "active": ("first", "First", 7),
        "expired": ("second", "Second", 7),
    }
    result = []
    for task_id in order:
        node_id, node_title, cooldown = fixtures[task_id]
        eligible = node_id == "first" or account == "owner"
        completed = False
        remaining = 0
        if with_progress:
            completed = account == "owner" or task_id in {"active", "expired"}
            if account == "owner" and task_id == "active":
                remaining = 12
            elif account == "other" and task_id == "expired":
                remaining = 18
        result.append({
            "id": task_id,
            "node_id": node_id,
            "node_title": node_title,
            "title": task_id,
            "prompt": f"Prompt {task_id}",
            "task_kind": "analysis",
            "starter_code": "",
            "solution_criteria": ["criterion"],
            "bonus_xp": 30,
            "cooldown_days": cooldown,
            "is_available": eligible and remaining == 0,
            "is_completed_once": completed,
            "cooldown_remaining_hours": remaining,
        })
    return result


async def _read_and_trace(db, engine, account: str, with_progress: bool):
    statements = []

    def record(_conn, _cursor, sql, _params, _ctx, _many):
        statements.append(" ".join(sql.lower().split()))

    event.listen(engine.sync_engine, "before_cursor_execute", record)
    try:
        rows = await get_available_reinforcement(user_id=account, session=db)
    finally:
        event.remove(engine.sync_engine, "before_cursor_execute", record)
        counts = {
            table: sum(f"from {table}" in sql for sql in statements)
            for table in ("roadmap_nodes", "learning_tasks", "user_task_progress",
                          "reinforcement_tasks", "user_reinforcement_progress")
        }
        # Keep just counts (not SQL parameters or private records), even if
        # the real route raises on a persisted SQLite datetime.
        print(f"reinforcement grouped account={account} progress={with_progress}: "
              f"statements={len(statements)} counts={counts}")
    assert counts == {
        "roadmap_nodes": 1,
        "learning_tasks": 1,
        "user_task_progress": 1,
        "reinforcement_tasks": 2,
        "user_reinforcement_progress": 1,
    }
    assert len(statements) == 6
    assert sum("join learning_tasks" in sql for sql in statements) == 1
    assert all(sql.startswith("select ") for sql in statements)
    assert not db.dirty and not db.new and not db.deleted
    return rows


@pytest.mark.asyncio
async def test_reinforcement_listing_without_reinforcement_progress():
    async with _fixture(with_progress=False) as (db, engine, order):
        for account in ("owner", "other"):
            rows = await _read_and_trace(db, engine, account, with_progress=False)
            assert rows == _expected(order, account, with_progress=False)


@pytest.mark.asyncio
async def test_reinforcement_listing_with_real_persisted_cooldowns():
    # Keep an independent case so an actual SQLite timestamp incompatibility
    # cannot obscure the no-progress query-count receipt.
    async with _fixture(with_progress=True) as (db, engine, order):
        for account in ("owner", "other"):
            rows = await _read_and_trace(db, engine, account, with_progress=True)
            assert rows == _expected(order, account, with_progress=True)

@pytest.mark.asyncio
@pytest.mark.parametrize(("scenario", "expected_count"), [
    ("empty", 1),
    ("no-normal", 2),
    ("no-reinforcement", 4),
])
async def test_reinforcement_listing_skips_empty_prefetches(scenario, expected_count):
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            if scenario != "empty":
                db.add(RoadmapNode(id="node", title="Node", summary="", sequence=1,
                                   estimated_hours=1, prerequisites=[], market_relevance=""))
            if scenario == "no-normal":
                db.add(ReinforcementTask(id="excluded", node_id="node", title="Excluded",
                                         prompt="Not eligible", task_kind="analysis"))
            elif scenario == "no-reinforcement":
                db.add(LearningTask(id="normal", node_id="node", title="Normal", brief="",
                                    task_kind="code", estimated_minutes=5, sequence=1))
            await db.commit()

        async with sessions() as db:
            statements = []

            def record(_conn, _cursor, sql, _params, _ctx, _many):
                statements.append(" ".join(sql.lower().split()))

            event.listen(engine.sync_engine, "before_cursor_execute", record)
            try:
                rows = await get_available_reinforcement(user_id="owner", session=db)
            finally:
                event.remove(engine.sync_engine, "before_cursor_execute", record)
            print(f"reinforcement empty scenario={scenario}: statements={len(statements)}")
            assert rows == []
            assert len(statements) == expected_count
            assert all(sql.startswith("select ") for sql in statements)
            assert not any("from user_reinforcement_progress" in sql for sql in statements)
            if scenario != "no-reinforcement":
                assert not any("from reinforcement_tasks" in sql for sql in statements)
                assert not any("from user_task_progress" in sql for sql in statements)
            assert not db.dirty and not db.new and not db.deleted
    finally:
        await engine.dispose()
