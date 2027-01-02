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
from app.services.review_priorities import build_priorities, review_priorities


def test_priorities_are_exact_criterion_observations_not_mastery():
    base = {
        "objective_id": "objective-a", "title": "Example", "lesson_id": "lesson-a",
        "item_id": "item-a", "item_version": 1, "attempt_id": "latest",
        "submitted_at": datetime.now(UTC),
        "rubric": [{"criterion_id": "bounds", "description": "Check boundaries"},
                   {"criterion_id": "contract", "description": "Check contract"}],
    }
    newer = {**base, "criteria_results": [
        {"criterion_id": "bounds", "status": "partial", "evidence_quote": "PRIVATE"},
        {"criterion_id": "contract", "status": "met"},
        {"criterion_id": "unknown", "status": "missed"},
    ]}
    older = {**base, "attempt_id": "earlier", "criteria_results": [
        {"criterion_id": "bounds", "status": "missed"},
        {"criterion_id": "contract", "status": "missed"},
    ]}
    result = build_priorities([newer, older])
    assert result["priority_count"] == 1
    item = result["priorities"][0]
    assert item["criterion_id"] == "bounds"
    assert item["latest_status"] == "partial"
    assert item["observations"] == 2 and item["missed"] == item["partial"] == 1
    assert item["latest_attempt_id"] == "latest"
    assert "PRIVATE" not in str(result) and "unknown" not in str(result)
    assert build_priorities([])["status"] == "no_evidence"


@pytest.mark.asyncio
async def test_private_latest_current_independent_evidence():
    # Isolated synthetic memory database; never uses app's configured DB.
    engine = create_async_engine("sqlite+aiosqlite:///:memory:")
    sessions = async_sessionmaker(engine, expire_on_commit=False)
    now = datetime.now(UTC) - timedelta(days=1)
    try:
        async with engine.begin() as conn:
            await conn.run_sync(Base.metadata.create_all)
        async with sessions() as db:
            # SQLite test engine has foreign keys disabled by default. The
            # fixture creates only the rows necessary for this query.
            db.add(LearningObjective(id="objective-a", lesson_id="lesson-a",
                                     title="Example", content_revision=1))
            db.add(CatalogLessonPublication(lesson_id="lesson-a", catalog_revision=1,
                                            editorial_status="published", published_at=now))
            for version in (1, 2):
                db.add(ReviewItemVersion(
                    item_id="item-a", version=version, objective_id="objective-a",
                    kind="predict_output", variant_family_id="family-a",
                    prompt_markdown="PUBLIC", rubric=[
                        {"criterion_id": "bounds", "description": "Check boundaries"}
                    ], reference_answer="REFERENCE", explanation="Explanation",
                    estimated_seconds=30, publication_status="published",
                    semantic_hash=str(version), source_type="lesson", source_id="lesson-a",
                ))
            for user, events in (
                ("owner", [(2, False, "missed", "correct"), (2, False, "partial", "partial"),
                           (2, True, "missed", "incorrect"), (1, False, "missed", "incorrect"),
                           (2, False, "missed", "disputed"), (2, False, "missed", "incorrect"),
                           (2, False, "missed", "incorrect"), (2, False, "missed", "incorrect")]),
                ("other", [(2, False, "missed", "incorrect")]),
            ):
                state = ReviewState(id=str(uuid4()), user_id=user, objective_id="objective-a",
                                    active_content_revision=1, due_at=now, status="scheduled")
                session = ReviewSession(id=str(uuid4()), user_id=user, mode="daily",
                                        budget_seconds=600, timezone="UTC")
                db.add_all([state, session])
                for index, (version, hinted, status, verdict) in enumerate(events):
                    when = now + timedelta(seconds=index)
                    step = SessionStep(id=str(uuid4()), session_id=session.id, ordinal=index,
                                       review_state_id=state.id, item_id="item-a",
                                       item_version=version, expected_seconds=30)
                    attempt = RetentionAttempt(
                        id=str(uuid4()), user_id=user, session_id=session.id, step_id=step.id,
                        item_id=step.item_id, item_version=version, attempt_kind="answer",
                        hinted=hinted, idempotency_key=str(uuid4()), request_hash="example",
                        evaluation_status=verdict, submitted_at=when,
                        answer_payload={"answer": "PRIVATE"},
                    )
                    db.add_all([step, attempt])
                    db.add(RetentionEvaluation(
                        attempt_id=attempt.id, revision=1, method="deterministic",
                        status="incorrect" if verdict == "disputed" or (user == "owner" and index == 0) else verdict,
                        criteria_results=[{"criterion_id": "bounds", "status": status,
                                           "evidence_quote": "PRIVATE"}],
                        rubric_version=version,
                        evaluated_at=(when - timedelta(seconds=1) if user == "owner" and index == 6
                                      else datetime.now(UTC) + timedelta(days=1) if user == "owner" and index == 7
                                      else when),
                    ))
                    if user == "owner" and index in (0, 5):
                        # Index 0 is a legitimate update; index 5 deliberately
                        # has a stale stored verdict. Supersede an old missed verdict with a verified met
                        # criterion. Only the latest revision is eligible.
                        db.add(RetentionEvaluation(
                            attempt_id=attempt.id, revision=2, method="deterministic",
                            status="correct", rubric_version=version,
                            criteria_results=[{"criterion_id": "bounds", "status": "met"}],
                            evaluated_at=when + timedelta(seconds=1),
                        ))
            await db.commit()
            result = await review_priorities(db, "owner")
            assert result["sample_attempts"] == 2
            item = result["priorities"][0]
            assert item["observations"] == 2 and item["partial"] == item["met"] == 1
            assert item["missed"] == 0 and item["item_version"] == 2
            assert "PRIVATE" not in str(result) and "REFERENCE" not in str(result)
            assert (await review_priorities(db, "other"))["sample_attempts"] == 1
            assert (await review_priorities(db, "stranger"))["status"] == "no_evidence"
            assert (await review_priorities(db, "owner", "others-objective"))["status"] == "no_evidence"
    finally:
        await engine.dispose()
