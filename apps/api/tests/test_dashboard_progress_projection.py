"""Dashboard separates recorded history from current authored completion."""

from datetime import UTC, datetime, timedelta

import pytest
from sqlalchemy import event, select
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes.learning import dashboard
from app.core.config import get_settings
from app.db.base import Base
from app.db.models import LearningTask, QuizAttempt, ReviewCard, RoadmapNode, UserTaskProgress
from app.services.analytics import calculate_readiness


@pytest.mark.asyncio
@pytest.mark.parametrize("canonical", [True, False])
@pytest.mark.parametrize("scenario", ["partial", "all", "empty"])
async def test_dashboard_projects_owner_progress_and_preserves_response(monkeypatch, canonical, scenario):
    monkeypatch.setattr(get_settings(), "retention_enabled", canonical)
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    task_ids = [] if scenario == "empty" else ["task-a", "task-b", "task-c"]
    owner_completed = set(task_ids if scenario == "all" else task_ids[:1])
    other_completed = {"task-b"} if task_ids else set()
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add(RoadmapNode(id="node", title="Node", summary="", sequence=1,
                               estimated_hours=1, prerequisites=[], market_relevance=""))
            for index, task_id in enumerate(task_ids, start=1):
                db.add(LearningTask(
                    id=task_id, node_id="node", title=task_id, brief="",
                    task_kind="code", estimated_minutes=5, sequence=index,
                    solution_code="fixture reference",
                ))
                status = "completed" if task_id in owner_completed else "legacy-unknown"
                db.add(UserTaskProgress(
                    user_id="owner", task_id=task_id, status=status,
                    submitted_code="fixture owner text",
                ))
            if task_ids:
                db.add(UserTaskProgress(
                    user_id="other", task_id="task-b", status="completed",
                    submitted_code="fixture other text",
                ))

            # The disposable SQLite fixture permits a legacy orphan reference.
            # Existing dashboard counts completed progress rows, even if their
            # authored task is no longer present. Do not change this contract.
            db.add(UserTaskProgress(
                user_id="owner", task_id="removed-task", status="completed",
                submitted_code="fixture orphan text",
            ))
            db.add(UserTaskProgress(
                user_id="foreign", task_id="foreign-removed-task", status="completed",
            ))
            now = datetime.now(UTC)
            if task_ids:
                db.add_all([
                    QuizAttempt(user_id="owner", node_id="node", score=0.2, answers={},
                                created_at=now - timedelta(days=1)),
                    QuizAttempt(user_id="owner", node_id="node", score=0.8, answers={},
                                created_at=now),
                    QuizAttempt(user_id="other", node_id="node", score=0.4, answers={},
                                created_at=now),
                ])
            db.add_all([
                ReviewCard(user_id="owner", source_id="owner-due", due_at=now - timedelta(days=1)),
                ReviewCard(user_id="owner", source_id="owner-future", due_at=now + timedelta(days=1)),
                ReviewCard(user_id="foreign", source_id="foreign-due", due_at=now - timedelta(days=1)),
            ])
            await db.commit()

        async with sessions() as db:
            # Keep the original unordered full authored-task SELECT as the
            # comparison order. The optimization does not alter this query.
            original_order = list((await db.scalars(select(LearningTask))).all())
            assert {task.id for task in original_order} == set(task_ids)
            for account, completed in [
                ("owner", owner_completed), ("other", other_completed),
            ]:
                statements = []

                def record(_conn, _cursor, sql, _params, _ctx, _many, captured=statements):
                    captured.append(" ".join(sql.lower().split()))

                event.listen(engine.sync_engine, "before_cursor_execute", record)
                try:
                    result = await dashboard(user_id=account, session=db)
                finally:
                    event.remove(engine.sync_engine, "before_cursor_execute", record)
                next_task = next((task for task in original_order if task.id not in completed), None)
                done = len(completed) + (1 if account == "owner" else 0)
                quiz = None if canonical or not task_ids else (80 if account == "owner" else 40)
                legacy_readiness = {
                    ("owner", "partial"): 47,
                    ("owner", "all"): 94,
                    ("owner", "empty"): 0,
                    ("other", "partial"): 35,
                    ("other", "all"): 35,
                    ("other", "empty"): 0,
                }
                assert result == {
                    "completed_tasks": done,
                    "current_completed_tasks": len(completed),
                    "total_tasks": len(task_ids),
                    "readiness_percent": None if canonical else legacy_readiness[(account, scenario)],
                    "reviews_due": None if canonical else (1 if account == "owner" else 0),
                    "quiz_average_percent": quiz,
                    "weakest_node_id": "node" if quiz is not None else None,
                    "next_action": f"Наступне: {next_task.title}" if next_task else
                                   "Усі практики завершено — оберіть pet-проєкт і mock interview.",
                }
                assert len(statements) == (2 if canonical else 4)
                progress_queries = [sql for sql in statements if "from user_task_progress" in sql]
                assert len(progress_queries) == 1
                selected = progress_queries[0].split(" from user_task_progress", 1)[0]
                assert selected == "select user_task_progress.task_id, user_task_progress.status"
                assert "submitted_code" not in progress_queries[0]
                assert "where user_task_progress.user_id" in progress_queries[0]
                assert sum("from learning_tasks" in sql for sql in statements) == 1
                assert all(sql.startswith("select ") for sql in statements)
                assert not db.dirty and not db.new and not db.deleted
                print(f"dashboard scenario={scenario} canonical={canonical} account={account} "
                      f"selects={len(statements)} progress_columns=2")
                if not canonical:
                    readiness = await calculate_readiness(account, db)
                    expected_practice = round(len(completed) / len(task_ids) * 100) if task_ids else 0
                    assert readiness["practice_percent"] == expected_practice
                    assert not db.dirty and not db.new and not db.deleted
    finally:
        await engine.dispose()
