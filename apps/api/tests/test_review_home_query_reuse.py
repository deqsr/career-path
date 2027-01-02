"""Query-shape regression for the read-only review home."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.base import Base
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    Lesson,
    ReviewItemVersion,
    ReviewState,
    RoadmapNode,
    UserLessonProgress,
)
from app.services.review_session import _eligible_items, retention_home


@pytest.mark.asyncio
async def test_home_reuses_inputs_and_planner_selects_metadata_only():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    statements = []

    @event.listens_for(engine.sync_engine, "before_cursor_execute")
    def record(_conn, _cursor, statement, _parameters, _context, _many):
        if statement.lstrip().upper().startswith("SELECT"):
            statements.append(statement)

    now = datetime(2026, 1, 1, tzinfo=UTC)
    user = str(uuid4())
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with async_sessionmaker(engine, expire_on_commit=False)() as db:
            db.add(RoadmapNode(id="node", title="Module", summary="summary",
                               sequence=1, estimated_hours=1, market_relevance="Synthetic"))
            db.add(Lesson(id="lesson", node_id="node", sequence=1, title="Lesson",
                          outcome="Outcome", content_markdown="Content"))
            db.add(CatalogLessonPublication(lesson_id="lesson", catalog_revision=1,
                                            editorial_status="published", published_at=now))
            db.add(UserLessonProgress(user_id=user, lesson_id="lesson",
                                      is_completed=True, completed_at=now))
            for i, status in enumerate(("scheduled", "new", "suspended")):
                objective = f"objective-{i}"
                db.add(LearningObjective(id=objective, lesson_id="lesson", title=objective))
                db.add(ReviewState(user_id=user, objective_id=objective, status=status,
                                   due_at=now - timedelta(days=1)))
                db.add(ReviewItemVersion(
                    item_id=f"item-{i}", version=1, objective_id=objective, kind="choice",
                    variant_family_id=objective, prompt_markdown="Prompt",
                    reference_answer="Reference", explanation="Explanation", estimated_seconds=20,
                    semantic_hash=f"hash-{i}", source_type="lesson", source_id="lesson",
                    publication_status="published",
                ))
            other = str(uuid4())
            for owner, item_id in ((user, "own-note"), (other, "foreign-note")):
                db.add(LearningObjective(id=item_id, owner_user_id=owner, title=item_id))
                db.add(ReviewState(user_id=user, objective_id=item_id, status="scheduled",
                                   due_at=now - timedelta(days=1)))
                db.add(ReviewItemVersion(
                    item_id=item_id, version=1, objective_id=item_id, kind="choice",
                    variant_family_id=item_id, prompt_markdown="Prompt",
                    reference_answer="Reference", explanation="Explanation", estimated_seconds=20,
                    semantic_hash=f"hash-{item_id}", source_type="note", source_id=item_id,
                    owner_user_id=owner, publication_status="published",
                ))
            await db.commit()
            statements.clear()
            home = await retention_home(db, user, now)
            assert home["due_count"] == 2
            assert home["new_count"] == 1
            assert len(statements) == 12
            assert sum("FROM review_states" in sql for sql in statements) == 1
            assert sum("FROM user_lesson_progress" in sql for sql in statements) == 1
            assert sum("FROM catalog_lesson_publications" in sql for sql in statements) == 1
            assert not any("review_item_versions.reference_answer" in sql for sql in statements)
            assert not any("review_item_versions.response_spec" in sql for sql in statements)
            candidates = await _eligible_items(db, user, now)
            assert {item.item_id for item in candidates} == {"item-0", "item-1", "own-note"}
    finally:
        await engine.dispose()
