"""Persisted empty work is an explicit draft, not missing code."""

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes import tasks
from app.db.base import Base
from app.db.models import LearningTask, RoadmapNode, UserTaskProgress


@pytest.mark.asyncio
async def test_task_detail_preserves_explicit_empty_code_and_none_fallback():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as session:
            session.add(RoadmapNode(id="node", title="Node", summary="Fixture", sequence=1,
                                    estimated_hours=1, market_relevance="Fixture"))
            session.add(LearningTask(id="task", node_id="node", title="Task", brief="Fixture",
                                     task_kind="code", estimated_minutes=1, sequence=1,
                                     starter_code="# starter", solution_code="# solution"))
            session.add_all([
                UserTaskProgress(user_id="empty-completed", task_id="task", status="completed",
                                 submitted_code=""),
                UserTaskProgress(user_id="empty-in-progress", task_id="task", status="in_progress",
                                 submitted_code=""),
                UserTaskProgress(user_id="none-completed", task_id="task", status="completed",
                                 submitted_code=None),
                UserTaskProgress(user_id="nonempty", task_id="task", status="completed",
                                 submitted_code="# work"),
            ])
            await session.commit()
        async with sessions() as session:
            for owner, expected, status in [
                ("empty-completed", "", "completed"),
                ("empty-in-progress", "", "in_progress"),
                ("none-completed", "# solution", "completed"),
                ("nonempty", "# work", "completed"),
                ("stranger", None, "not_started"),
            ]:
                detail = await tasks.get_task("task", owner, session)
                assert detail["submitted_code"] == expected
                assert detail["status"] == status
    finally:
        await engine.dispose()
