import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes.roadmap import get_module, get_roadmap
from app.db.base import Base
from app.db.models import (
    LearningTask,
    Lesson,
    LessonStep,
    RoadmapNode,
    UserLessonProgress,
    UserTaskProgress,
)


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
            for lesson_id, node, sequence in [
                ("lesson-1", "base", 1), ("lesson-2", "base", 2), ("lesson-other", "locked", 1),
            ]:
                db.add(Lesson(id=lesson_id, node_id=node, title=lesson_id, outcome="",
                              content_markdown="", sequence=sequence))
            # Count distinct persisted steps, not order values; zero-step lessons remain visible.
            for step_id, lesson_id in [
                ("step-1", "lesson-1"), ("step-2", "lesson-1"), ("step-other", "lesson-other"),
            ]:
                db.add(LessonStep(id=step_id, lesson_id=lesson_id, title=step_id,
                                  content_markdown="", step_order=1))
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
            statements = []

            def record(_conn, _cursor, sql, _params, _ctx, _many):
                statements.append(sql.lower().lstrip())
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
            other = await get_roadmap(user_id="other", session=db)
            other_flags = {task["id"]: task["is_unlocked"] for node in other["nodes"] for task in node["tasks"]}
            assert other_flags["direct"] is False and other_flags["fallback"] is False
            assert other_flags["incomplete"] is True and other_flags["locked-task"] is False

            expected_lessons = {
                "base": [("lesson-1", 1, 2), ("lesson-2", 2, 0)],
                "locked": [("lesson-other", 1, 1)],
                "no-lessons": [],
            }
            for account, roadmap, completed in [
                ("owner", owner, {"lesson-1", "lesson-other"}),
                ("other", other, {"lesson-2"}),
            ]:
                for node in roadmap["nodes"]:
                    selects.clear()
                    statements.clear()
                    event.listen(engine.sync_engine, "before_cursor_execute", record)
                    try:
                        detail = await get_module(node["id"], user_id=account, session=db)
                    finally:
                        event.remove(engine.sync_engine, "before_cursor_execute", record)
                    rows = expected_lessons[node["id"]]
                    assert detail["lessons"] == [
                        {
                            "id": lesson_id, "title": lesson_id, "outcome": "",
                            "sequence": sequence, "steps_count": count,
                            "is_completed": lesson_id in completed,
                        }
                        for lesson_id, sequence, count in rows
                    ]
                    assert detail["id"] == node["id"]
                    assert detail["quiz"] == {"questions_count": 0, "best_score": None}
                    assert {task["id"]: (task["status"], task["is_unlocked"])
                            for task in detail["tasks"]} == {
                        task["id"]: (task["status"], task["is_unlocked"]) for task in node["tasks"]
                    }
                    count_selects = [sql for sql in selects if "from lesson_steps" in sql]
                    assert len(count_selects) == (1 if rows else 0)
                    if rows:
                        assert "count(lesson_steps.id)" in count_selects[0]
                        assert "group by lesson_steps.lesson_id" in count_selects[0]
                    assert all(sql.startswith("select") for sql in statements)
            assert not db.dirty and not db.new and not db.deleted
    finally:
        await engine.dispose()
