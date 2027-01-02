"""The explicit task brief contains authored fields only, never private progress."""

import hashlib
import json

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes import tasks
from app.core.security import current_user_id
from app.db.base import Base
from app.db.models import LearningTask, RoadmapNode, UserTaskProgress
from app.db.session import get_session


@pytest.mark.asyncio
async def test_task_ai_brief_is_canonical_bounded_scope_and_source_fingerprinted():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine)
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
            session.add(LearningTask(
                id="task", node_id="node", title="Тест", brief="Authored fixture",
                task_kind="code", estimated_minutes=1, sequence=1,
                acceptance_criteria=["One criterion"], starter_code="",
                solution_code="hidden-solution", solution_explanation="hidden-answer",
            ))
            session.add(UserTaskProgress(user_id="owner", task_id="task", status="completed",
                                         submitted_code="private-draft"))
            await session.commit()

        async def get_db():
            async with sessions() as session:
                yield session

        app = FastAPI()
        app.include_router(tasks.router)
        app.dependency_overrides[current_user_id] = lambda: "owner"
        app.dependency_overrides[get_session] = get_db
        async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
            receipt = await client.get("/tasks/task/ai-brief")
            assert receipt.status_code == 200
            body = receipt.json()
            contract = {"task_id": "task", "title": "Тест", "brief": "Authored fixture",
                        "task_kind": "code", "acceptance_criteria": ["One criterion"],
                        "starter_code": ""}
            assert body["contract"] == contract
            encoded = json.dumps(contract, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
            assert body["source_digest"] == hashlib.sha256(encoded.encode("utf-8")).hexdigest()
            assert body["source_digest"] in body["copy_prompt"] and encoded in body["copy_prompt"]
            assert body["provider_called"] is False and body["learning_credit"] is False
            assert "hidden-solution" not in receipt.text and "hidden-answer" not in receipt.text
            assert "private-draft" not in receipt.text
            assert len(selects) == 1
            assert "solution_code" not in selects[0] and "user_task_progress" not in selects[0]
            assert (await client.get("/tasks/unknown/ai-brief")).status_code == 404

            async with sessions() as session:
                task = await session.get(LearningTask, "task")
                task.brief = "Changed authored fixture"
                await session.commit()
            updated = (await client.get("/tasks/task/ai-brief")).json()
            assert updated["source_digest"] != body["source_digest"]
    finally:
        await engine.dispose()
