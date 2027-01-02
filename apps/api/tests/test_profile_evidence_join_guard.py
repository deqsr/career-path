from datetime import UTC, datetime
from uuid import uuid4

import pytest

from app.db.models import (
    RetentionAttempt,
    RetentionEvaluation,
    ReviewItemVersion,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.db.session import SessionLocal
from app.services.profile_report import recent_evidence
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_report_requires_attributable_authored_item_and_latest_matching_rubric():
    user, stranger = str(uuid4()), str(uuid4())
    item_id = "pc-1-conversion-a"
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1})
        state = ReviewState(user_id=user, objective_id="pc-1-conversion", due_at=datetime.now(UTC),
                            active_content_revision=2)  # exact historical item v1 remains observable
        foreign_state = ReviewState(user_id=stranger, objective_id="pc-1-conversion", due_at=datetime.now(UTC))
        db.add_all([state, foreign_state])
        db.add(ReviewItemVersion(
            item_id="fixture-private-note", version=1, objective_id=state.objective_id,
            kind="choice", variant_family_id="fixture", prompt_markdown="private fixture",
            reference_answer="private fixture", explanation="private fixture", estimated_seconds=60,
            semantic_hash="fixture", source_type="note", source_id="fixture", owner_user_id=user,
            publication_status="published", rubric=[{"criterion_id": "private_fixture"}],
        ))
        await db.flush()

        async def attempt(*, mode="daily", owner=user, review_state=state, step_item=item_id,
                          submitted_item=item_id, version=1, step_version=1,
                          status="correct", latest_bad_rubric=False):
            session = ReviewSession(user_id=owner, mode=mode, budget_seconds=600, timezone="UTC")
            db.add(session)
            await db.flush()
            step = SessionStep(session_id=session.id, ordinal=0, review_state_id=review_state.id,
                               item_id=step_item, item_version=step_version, expected_seconds=60)
            db.add(step)
            await db.flush()
            row = RetentionAttempt(user_id=user, session_id=session.id, step_id=step.id,
                                   item_id=submitted_item, item_version=version, attempt_kind="answer",
                                   idempotency_key=str(uuid4()), request_hash="fixture",
                                   evaluation_status=status, answer_payload={"text": "private answer"})
            db.add(row)
            await db.flush()
            criteria = [{"criterion_id": "result", "status": "met"},
                        {"criterion_id": "private_fixture", "status": "met"}]
            db.add(RetentionEvaluation(attempt_id=row.id, revision=1, method="deterministic",
                                       status="correct", rubric_version=1, criteria_results=criteria))
            if latest_bad_rubric:
                db.add(RetentionEvaluation(attempt_id=row.id, revision=2, method="deterministic",
                                           status="correct", rubric_version=99, criteria_results=criteria))
            await db.flush()
            return row.id

        accepted_daily = await attempt()
        accepted_practice = await attempt(mode="practice")
        await attempt(mode="quiz")
        await attempt(owner=stranger)
        await attempt(review_state=foreign_state)
        await attempt(step_item="pc-1-print-a")
        await attempt(submitted_item="pc-1-print-a", step_item="pc-1-print-a")
        await attempt(version=2, step_version=2)
        await attempt(step_version=2)
        await attempt(submitted_item="fixture-private-note", step_item="fixture-private-note")
        for status in ("pending", "disputed", "unavailable", "partial", "incorrect"):
            await attempt(status=status)
        await attempt(latest_bad_rubric=True)

        evidence = await recent_evidence(db, user)
        assert {row.attempt for row in evidence} == {accepted_daily, accepted_practice}
        assert all(row.criteria == ("result=met",) for row in evidence)
        assert "private" not in str(evidence)
