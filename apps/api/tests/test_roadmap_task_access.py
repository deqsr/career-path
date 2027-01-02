import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes.roadmap import get_module, get_roadmap
from app.db.base import Base
from app.db.models import LearningTask, Lesson, RoadmapNode, UserLessonProgress, UserTaskProgress


@pytest.mark.asyncio
async def test_roadmap_task_access_matches_module_rule_and_account_scope():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            for index, (node, prerequisites) in enumerate([
                ("base", []), ("locked", ["base"]), ("no-lessons", []),
            ], start=1):
                db.add(RoadmapNode(id=node, title=node, summary="", sequence=index,
                                   estimated_hours=1, prerequisites=prerequisites, market_relevance=""))
            for lesson_id, node in [("lesson-1", "base"), ("lesson-2", "base"), ("lesson-other", "locked")]:
                db.add(Lesson(id=lesson_id, node_id=node, title=lesson_id, outcome="",
                              content_markdown="", sequence=1))
            for index, (task_id, node, target, prereqs) in enumerate([
                ("direct", "base", "lesson-1", []),
                ("fallback", "base", None, [{"lesson_id": "lesson-1"}]),
                ("incomplete", "base", "lesson-2", []),
                ("completed", "base", "lesson-2", []),
                ("no-target", "base", None, []),
                ("wrong-node", "base", "lesson-other", []),
                ("locked-task", "locked", "lesson-other", []),
                ("standalone", "no-lessons", None, []),
            ], start=1):
                db.add(LearningTask(id=task_id, node_id=node, title=task_id, brief="", task_kind="code",
                                    estimated_minutes=5, sequence=index, target_lesson_id=target,
                                    prerequisites=prereqs))
            db.add_all([
                UserLessonProgress(user_id="owner", lesson_id="lesson-1", is_completed=True),
                UserLessonProgress(user_id="owner", lesson_id="lesson-2", is_completed=False),
                UserLessonProgress(user_id="owner", lesson_id="lesson-other", is_completed=True),
                UserTaskProgress(user_id="owner", task_id="completed", status="completed"),
                UserLessonProgress(user_id="other", lesson_id="lesson-2", is_completed=True),
            ])
            await db.commit()
            selects = []

            def record(_conn, _cursor, sql, _params, _ctx, _many):
                if sql.lstrip().upper().startswith("SELECT"):
                    selects.append(sql.lower())

            event.listen(engine.sync_engine, "before_cursor_execute", record)
            try:
                owner = await get_roadmap(user_id="owner", session=db)
            finally:
                event.remove(engine.sync_engine, "before_cursor_execute", record)
            assert len(selects) == 5
            assert sum("from user_lesson_progress" in sql for sql in selects) == 1
            by_node = {node["id"]: node for node in owner["nodes"]}
            assert by_node["base"]["unlocked"] is True
            assert by_node["locked"]["unlocked"] is False
            flags = {task["id"]: task["is_unlocked"] for node in owner["nodes"] for task in node["tasks"]}
            assert flags == {
                "direct": True, "fallback": True, "incomplete": False, "completed": True,
                "no-target": False, "wrong-node": False, "locked-task": True, "standalone": True,
            }
            assert next(t for t in by_node["base"]["tasks"] if t["id"] == "fallback")["target_lesson_id"] is None
            for node in owner["nodes"]:
                detail = await get_module(node["id"], user_id="owner", session=db)
                assert {task["id"]: task["is_unlocked"] for task in detail["tasks"]} == {
                    task["id"]: task["is_unlocked"] for task in node["tasks"]
                }
            other = await get_roadmap(user_id="other", session=db)
            other_flags = {task["id"]: task["is_unlocked"] for node in other["nodes"] for task in node["tasks"]}
            assert other_flags["direct"] is False and other_flags["fallback"] is False
            assert other_flags["incomplete"] is True and other_flags["locked-task"] is False
            assert not db.dirty and not db.new
    finally:
        await engine.dispose()
