from datetime import UTC, datetime, timedelta
from uuid import uuid4

import pytest
from sqlalchemy.ext.asyncio import async_sessionmaker, create_async_engine

from app.db.base import Base
from app.db.models import (
    CatalogLessonPublication,
    LearningObjective,
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.services.practice_follow_up import practice_follow_up_objectives
from app.services.review_session import snapshot


@pytest.mark.asyncio
async def test_completed_practice_follow_up_uses_consistent_independent_observations_only():
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    now = datetime.now(UTC) - timedelta(days=1)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            db.add(CatalogLessonPublication(lesson_id="lesson", catalog_revision=1,
                                            editorial_status="published", published_at=now))
            complete = ReviewSession(id=str(uuid4()), user_id="owner", mode="practice", status="completed",
                                     budget_seconds=0, timezone="UTC")
            active = ReviewSession(id=str(uuid4()), user_id="owner", mode="practice", status="active",
                                   budget_seconds=0, timezone="UTC")
            db.add_all([complete, active])
            states = {}
            for goal in ("miss-old", "partial", "miss-latest", "miss-newer", "hinted", "mismatch",
                         "old-version", "correct-after", "private", "unavailable"):
                db.add(LearningObjective(id=goal, lesson_id="lesson", title=goal,
                                         owner_user_id="owner" if goal == "private" else None))
                state = ReviewState(id=str(uuid4()), user_id="owner", objective_id=goal, due_at=now)
                db.add(state)
                states[goal] = state.id
                item_ids = (f"{goal}-a", f"{goal}-b") if goal == "correct-after" else (f"{goal}-a",)
                for item_id in item_ids:
                    for version in (1, 2) if goal == "old-version" else (1,):
                        db.add(ReviewItemVersion(
                            item_id=item_id, version=version, objective_id=goal, kind="predict_output",
                            variant_family_id=goal, prompt_markdown="Example", rubric=[],
                            reference_answer="PRIVATE", explanation="Example", estimated_seconds=30,
                            publication_status="published", semantic_hash=f"{item_id}-{version}",
                            source_type="note" if goal == "private" else "lesson", source_id="lesson",
                            owner_user_id="owner" if goal == "private" else None,
                        ))
            records = [
                ("miss-old", "a", "incorrect", "incorrect", False),
                ("partial", "a", "partial", "partial", False),
                ("miss-latest", "a", "incorrect", "incorrect", False),
                ("miss-newer", "a", "partial", "partial", False),
                ("hinted", "a", "incorrect", "incorrect", True),
                ("mismatch", "a", "incorrect", "partial", False),
                ("old-version", "a", "incorrect", "incorrect", False),
                ("correct-after", "a", "partial", "partial", False),
                ("correct-after", "b", "correct", "correct", False),
                ("private", "a", "incorrect", "incorrect", False),
                ("unavailable", "a", "unavailable", "unavailable", False),
            ]
            for ordinal, (goal, suffix, stored, verdict, hinted) in enumerate(records):
                when = now + timedelta(minutes=ordinal)
                step = SessionStep(id=str(uuid4()), session_id=complete.id, ordinal=ordinal,
                                   review_state_id=states[goal], item_id=f"{goal}-{suffix}",
                                   item_version=1, expected_seconds=30, status="finished")
                attempt = RetentionAttempt(
                    id=str(uuid4()), user_id="owner", session_id=complete.id, step_id=step.id,
                    item_id=step.item_id, item_version=1, attempt_kind="answer", hinted=hinted,
                    idempotency_key=str(uuid4()), request_hash="example", evaluation_status=stored,
                    submitted_at=when, answer_payload={"answer": "PRIVATE"},
                )
                if goal == "partial":
                    db.add(RetentionEvaluation(
                        attempt_id=attempt.id, revision=1, method="deterministic", status="incorrect",
                        criteria_results=[], rubric_version=1, evaluated_at=when,
                    ))
                db.add_all([step, attempt, RetentionEvaluation(
                    attempt_id=attempt.id, revision=2 if goal == "partial" else 1, method="deterministic", status=verdict,
                    criteria_results=[], rubric_version=1, evaluated_at=when,
                )])
            await db.commit()
            result = await snapshot(db, "owner", complete.id)
            follow_ups = result["summary"]["follow_up_objectives"]
            assert [(row["objective_id"], row["observed_status"]) for row in follow_ups] == [
                ("miss-newer", "partial"), ("miss-latest", "incorrect"), ("partial", "partial")
            ]
            assert all(row["lesson_id"] == "lesson" for row in follow_ups)
            assert "PRIVATE" not in str(follow_ups)
            assert await practice_follow_up_objectives(db, "stranger", complete.id) == []
            assert await practice_follow_up_objectives(db, "owner", active.id) == []
            assert not db.dirty and not db.new
            assert result["summary"]["xp_awarded"] == 0 and result["summary"]["scheduled"] == []
    finally:
        await engine.dispose()
