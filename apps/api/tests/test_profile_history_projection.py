from datetime import datetime
from types import SimpleNamespace
from unittest.mock import patch

import pytest
from sqlalchemy import event
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.api.routes import profile
from app.db.models import Base, StudentEvaluation, User


@pytest.mark.asyncio
async def test_profile_projects_history_and_loads_only_current_detail():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    queries = []

    @event.listens_for(engine.sync_engine, "before_cursor_execute")
    def capture(conn, cursor, statement, parameters, context, executemany):
        if statement.startswith("SELECT") and "FROM student_evaluations" in statement:
            queries.append(statement)

    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        sessions = async_sessionmaker(engine)
        async with sessions() as session:
            session.add(User(id="owner", email="sample@example.test", password_hash="unused"))
            for i, (owner, kind) in enumerate([
                ("owner", "rules"), ("owner", "rules"), ("owner", "old"), ("other", "rules"),
            ]):
                session.add(StudentEvaluation(
                    id=f"row-{i}", user_id=owner, evaluator_type=kind,
                    version_title=profile.VERIFIED_REPORT_TITLE, evaluator_name="За перевіреними даними",
                    overall_score=5, current_level_label="sample", summary="detail",
                    full_report_markdown=f"only-{i}", created_at=datetime(2025, 1, i + 1),
                ))
            await session.commit()
        async with sessions() as session:
            with patch.object(profile, "get_settings", return_value=SimpleNamespace(retention_enabled=True)):
                response = await profile.get_profile("owner", session)
        assert [row.id for row in response.evaluations_history] == ["row-2", "row-1", "row-0"]
        assert response.evaluations_history[0].overall_score is None
        assert response.latest_evaluation.full_report_markdown == "only-1"
        assert len(queries) == 2
        assert "full_report_markdown" not in queries[0] and "radar_competencies" not in queries[0]
        assert "full_report_markdown" in queries[1] and "student_evaluations.id =" in queries[1]
    finally:
        await engine.dispose()
