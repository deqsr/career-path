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
from app.services.review_metrics import retention_metrics


@pytest.mark.asyncio
async def test_transfer_and_delayed_counts_require_prior_verified_correct_answer():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    start = datetime.now(UTC) - timedelta(days=30)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            for objective, prior_status, prior_method, hinted, follow_mode, feedback_delay in [
                ("wrong-daily", "incorrect", "deterministic", False, "daily", 0),
                ("hint-daily", "correct", "deterministic", True, "daily", 0),
                ("self-daily", "correct", "self_check", False, "daily", 0),
                ("wrong-transfer", "incorrect", "deterministic", False, "practice", 0),
                ("conflict-daily", "incorrect", "deterministic", False, "daily", 0),
                ("rubric-daily", "correct", "deterministic", False, "daily", 0),
                ("good-daily", "correct", "deterministic", False, "daily", 0),
                ("good-transfer", "correct", "deterministic", False, "practice", 0),
                ("overlap-transfer", "correct", "deterministic", False, "practice", 3),
            ]:
                db.add(LearningObjective(id=objective, title=objective, lesson_id="lesson"))
                state = ReviewState(id=str(uuid4()), user_id="owner", objective_id=objective, due_at=start)
                db.add(state)
                for ordinal, (mode, verdict, method, used_hint, delay) in enumerate([
                    ("daily", prior_status, prior_method, hinted, feedback_delay),
                    (follow_mode, "correct", "deterministic", False, 0),
                ]):
                    when = start + timedelta(days=ordinal * 2)
                    item_id = f"{objective}-{ordinal}"
                    db.add(ReviewItemVersion(
                        item_id=item_id, version=1, objective_id=objective, kind="predict_output",
                        variant_family_id=objective, prompt_markdown="Example", rubric=[],
                        reference_answer="PRIVATE", explanation="Example", estimated_seconds=30,
                        publication_status="published", semantic_hash=item_id,
                        source_type="lesson", source_id="lesson", practice_only=mode == "practice",
                    ))
                    session = ReviewSession(id=str(uuid4()), user_id="owner", mode=mode,
                                            budget_seconds=600, timezone="UTC", status="completed")
                    step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=0,
                                       review_state_id=state.id, item_id=item_id,
                                       item_version=1, expected_seconds=30)
                    attempt = RetentionAttempt(
                        id=str(uuid4()), user_id="owner", session_id=session.id, step_id=step.id,
                        item_id=item_id, item_version=1, attempt_kind="answer", hinted=used_hint,
                        idempotency_key=str(uuid4()), request_hash="example", evaluation_status=verdict,
                        submitted_at=when,
                    )
                    db.add_all([session, step, attempt, RetentionEvaluation(
                        attempt_id=attempt.id, revision=1, method=method,
                        status="correct" if objective == "conflict-daily" and ordinal == 0 else verdict,
                        criteria_results=[], rubric_version=2 if objective == "rubric-daily" and ordinal == 0 else 1, evaluated_at=when + timedelta(days=delay),
                    )])
            await db.commit()
            result = await retention_metrics(db, "owner", start + timedelta(days=10))
            assert result["sample_count"] == 18
            assert result["delayed_verified"] == 1
            assert result["transfer_on_new_variant"] == 1
            assert not db.dirty and not db.new
    finally:
        await engine.dispose()
