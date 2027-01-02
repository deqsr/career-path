from datetime import UTC, datetime
from uuid import uuid4

import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.base import Base
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    ReviewItemVersion,
    ReviewState,
    UserLessonProgress,
)
from app.services.practice_format_preview import practice_formats


@pytest.mark.asyncio
async def test_format_preview_selects_only_exact_planner_metadata():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    now = datetime.now(UTC)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add_all([
                CatalogLessonPublication(lesson_id="lesson", catalog_revision=1,
                                         editorial_status="published", published_at=now),
                LearningObjective(id="objective", title="Example", lesson_id="lesson",
                                  prerequisite_lesson_ids=["lesson"]),
                UserLessonProgress(user_id="owner", lesson_id="lesson", is_completed=True),
                ReviewState(id=str(uuid4()), user_id="owner", objective_id="objective",
                            due_at=now, status="new"),
            ])
            for version in range(1, 21):
                db.add(ReviewItemVersion(
                    item_id="item-a", version=version, objective_id="objective", kind="predict_output",
                    variant_family_id="family", prompt_markdown="Example",
                    rubric=[], reference_answer="PRIVATE", explanation="Explanation",
                    estimated_seconds=30, publication_status="published", semantic_hash=str(version),
                    source_type="lesson", source_id="lesson", required_lesson_ids=["lesson"],
                ))
            for index in range(10):
                db.add(ReviewItemVersion(
                    item_id=f"item-b-{index}", version=1, objective_id="objective", kind="predict_output",
                    variant_family_id="family", prompt_markdown="Example", rubric=[],
                    reference_answer="PRIVATE", explanation="Explanation", estimated_seconds=60,
                    publication_status="published", semantic_hash=f"b-{index}",
                    source_type="lesson", source_id="lesson", required_lesson_ids=["lesson"],
                ))
            await db.commit()
            queries = []

            def record(_conn, cursor, sql, params, _ctx, _many):
                # The authored projection is separate from the planner's
                # necessary required_lesson_ids query.
                if ("FROM review_item_versions" in sql and "review_item_versions.estimated_seconds" in sql
                        and ("review_item_versions.reference_answer" in sql.split("FROM", 1)[0]
                             or "review_item_versions.required_lesson_ids" not in sql.split("FROM", 1)[0])):
                    queries.append((sql, params, len(cursor.description)))

            event.listen(engine.sync_engine, "after_cursor_execute", record)
            try:
                result = await practice_formats(db, "owner")
            finally:
                event.remove(engine.sync_engine, "after_cursor_execute", record)
            assert result["status"] == "available"
            [group] = result["formats"]
            [choice] = group["choices"]
            assert choice["item_id"] == "item-a" and choice["item_version"] == 20
            assert choice["estimated_seconds"] == 30 and choice["independent_accuracy"] is None
            assert "PRIVATE" not in str(result)
            [(sql, params, width)] = queries
            assert "reference_answer" not in sql and "response_spec" not in sql
            conn = await db.connection()
            count = (await conn.exec_driver_sql(f"SELECT COUNT(*) FROM ({sql}) AS selected_items", params)).scalar()
            assert (count, width) == (1, 5)
    finally:
        await engine.dispose()
