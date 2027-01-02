"""Navigation reads project only fields returned by the API."""

import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes import lessons, tasks
from app.api.schemas import ProgressInput
from app.db.base import Base
from app.db.models import LearningTask, Lesson, RoadmapNode, UserTaskProgress


async def collect_projection_receipts():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    selects = []

    @event.listens_for(engine.sync_engine, "before_cursor_execute")
    def capture(conn, cursor, statement, parameters, context, executemany):
        if statement.startswith("SELECT"):
            selects.append(statement)

    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as session:
            session.add(RoadmapNode(id="node", title="Node", summary="Fixture", sequence=1,
                                    estimated_hours=1, market_relevance="Fixture"))
            session.add(Lesson(id="lesson", node_id="node", title="Lesson", outcome="Fixture",
                               content_markdown="Fixture", sequence=1))
            for sequence, task_id in enumerate(("a", "b", "c"), 1):
                session.add(LearningTask(
                    id=task_id, node_id="node", title=task_id.upper(), brief="Fixture",
                    task_kind="code", estimated_minutes=1, sequence=sequence,
                    target_lesson_id="lesson", starter_code="# starter", solution_code="# solution",
                ))
            session.add(UserTaskProgress(user_id="owner", task_id="a", status="completed",
                                         submitted_code="# private draft"))
            await session.commit()
        async with sessions() as session:
            task = await tasks.get_task("b", "owner", session)
            lesson = await lessons.get_lesson("lesson", "owner", session)
            progress = await tasks.set_task_progress(
                "b", ProgressInput(status="in_progress", submitted_code=""), "owner", session,
            )
        return [task, lesson, progress], selects
    finally:
        await engine.dispose()


@pytest.mark.asyncio
async def test_task_navigation_and_lesson_recommendations_use_narrow_projections():
    (task, lesson, progress), selects = await collect_projection_receipts()
    assert task["prev_task"] == {"id": "a", "title": "A"}
    assert task["next_task"] == progress["next_task"] == {"id": "c", "title": "C"}
    assert progress["status"] == "in_progress"
    assert [row["id"] for row in lesson["recommended_tasks"]] == ["a", "b", "c"]
    assert lesson["recommended_tasks"][0]["status"] == "completed"
    navigation = [q for q in selects if "FROM learning_tasks" in q and "ORDER BY" in q]
    assert len(navigation) == 3
    assert all("solution_code" not in q and "starter_code" not in q for q in navigation)
    assert sum("learning_tasks.brief" in q for q in navigation) == 1
    status = next(q for q in selects if "FROM user_task_progress" in q and "task_id IN" in q)
    assert "submitted_code" not in status
