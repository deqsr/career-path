"""Exercise the SQL projection in a disposable SQLite database."""

from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.base import Base
from app.db.models import (
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.services.learner_model import objective_evidence, objective_mastery


class Capture:
    def __init__(self, db):
        self.db = db
        self.rows = []
        self.columns = []
        self.sql = []

    async def execute(self, statement):
        result = await self.db.execute(statement)
        rows = result.all()
        self.rows.append(len(rows))
        self.columns.append(len(statement.selected_columns))
        self.sql.append(str(statement))
        return type("Rows", (), {"all": lambda _self: rows})()


@pytest.mark.asyncio
async def test_projection_aggregates_latest_and_excludes_invalid_evidence():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    tables = [
        cls.__table__ for cls in (LearningObjective, ReviewState, ReviewSession,
                                 SessionStep, RetentionAttempt, RetentionEvaluation,
                                 ReviewItemVersion)
    ]
    try:
        async with engine.begin() as connection:
            await connection.run_sync(lambda conn: Base.metadata.create_all(conn, tables=tables))
        async with async_sessionmaker(engine)() as db:
            user = str(uuid4())
            other = str(uuid4())
            now = datetime(2026, 1, 1, tzinfo=UTC)
            objective = LearningObjective(id="o", lesson_id="lesson", title="Skill", content_revision=1)
            state = ReviewState(user_id=user, objective_id="o", due_at=now)
            stranger = ReviewState(user_id=other, objective_id="o", due_at=now)
            db.add_all([objective, state, stranger])
            db.add(ReviewItemVersion(
                item_id="item", version=1, objective_id="o", kind="choice",
                variant_family_id="family", prompt_markdown="prompt", reference_answer="reference",
                explanation="explanation", estimated_seconds=20, semantic_hash="hash",
                source_type="lesson", source_id="lesson", publication_status="published",
            ))
            await db.flush()
            for i in range(24):
                owner = other if i == 23 else user
                session = ReviewSession(user_id=owner, mode="daily", budget_seconds=600, timezone="UTC")
                db.add(session)
                await db.flush()
                step = SessionStep(
                    session_id=session.id, ordinal=0, review_state_id=state.id,
                    item_id="item", item_version=1, expected_seconds=20,
                )
                db.add(step)
                await db.flush()
                status = "correct" if i % 2 == 0 else "incorrect"
                attempt = RetentionAttempt(
                    user_id=user, session_id=session.id, step_id=step.id,
                    item_id="item", item_version=1, attempt_kind="answer",
                    hinted=i == 20, active_duration_seconds=20, idempotency_key=str(uuid4()),
                    request_hash="fixture", answer_payload={"text": "x" * 1000},
                    evaluation_status="unavailable" if i == 21 else status,
                    submitted_at=now + timedelta(days=i),
                )
                db.add(attempt)
                await db.flush()
                for revision in (1, 2, 3):
                    db.add(RetentionEvaluation(
                        attempt_id=attempt.id, revision=revision, method="deterministic",
                        status=status if revision == 3 else "correct",
                        rubric_version=2 if i == 22 else 1,
                        evaluated_at=now + timedelta(days=i), feedback="x" * 1000,
                    ))
            await db.commit()
            capture = Capture(db)
            assert await objective_mastery(capture, user) == [
                {"objective_id": "o", "attempts": 20, "accuracy": 0.5, "average_seconds": 20}
            ]
            assert capture.rows == [1]
            assert capture.columns == [4]
            evidence = Capture(db)
            result = await objective_evidence(evidence, user)
            assert result[0]["independent_attempts"] == 20
            assert result[0]["assisted_attempts"] == 1
            assert len(evidence.rows) == 1
            assert evidence.columns == [19]
            assert "answer_payload" not in evidence.sql[0]
            assert "feedback" not in evidence.sql[0]
            assert "draft_payload" not in evidence.sql[0]
    finally:
        await engine.dispose()
