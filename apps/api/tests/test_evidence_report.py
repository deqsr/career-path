import json
from datetime import UTC, datetime
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.schemas.retention import AIConnection
from app.core.config import get_settings
from app.core.security import create_access_token
from app.db.models import (
    RetentionAttempt,
    RetentionEvaluation,
    ReviewSession,
    ReviewState,
    SessionStep,
)
from app.db.session import SessionLocal
from app.main import app
from app.services import profile_report
from app.services.profile_report import Evidence, coaching_question, recent_evidence
from app.services.review_catalog import publish_module


@pytest.mark.asyncio
async def test_report_cites_only_owned_current_independent_evidence(monkeypatch):
    user, stranger = str(uuid4()), str(uuid4())
    async with SessionLocal() as db:
        await publish_module(db, "python-core", lesson_numbers={1, 2, 3})
        accepted = []
        for owner in (user, stranger):
            state = ReviewState(user_id=owner, objective_id="pc-1-conversion",
                                due_at=datetime.now(UTC), active_content_revision=1)
            session = ReviewSession(id=str(uuid4()), user_id=owner, mode="daily",
                                    budget_seconds=600, timezone="UTC")
            db.add_all([state, session])
            await db.flush()
            for i in range(3):
                step = SessionStep(id=str(uuid4()), session_id=session.id, review_state_id=state.id,
                                   ordinal=i, item_id="pc-1-conversion-a", item_version=1,
                                   expected_seconds=60)
                attempt = RetentionAttempt(
                    id=str(uuid4()), step_id=step.id, session_id=session.id, user_id=owner,
                    item_id=step.item_id, item_version=1, attempt_kind="answer", hinted=i == 1,
                    idempotency_key=str(uuid4()), request_hash="test", active_duration_seconds=12,
                    answer_payload={"text": "not for the report"}, evaluation_status="correct")
                db.add_all([step, attempt])
                await db.flush()
                db.add(RetentionEvaluation(attempt_id=attempt.id, revision=1, method="deterministic",
                                           status="correct", criteria_results=[], rubric_version=1))
                if i == 2:
                    db.add(RetentionEvaluation(attempt_id=attempt.id, revision=2, method="self_check",
                                               status="correct", criteria_results=[], rubric_version=1))
                if i == 0 and owner == user:
                    accepted.append(attempt.id)
        await db.flush()
        evidence = await recent_evidence(db, user)
        assert [entry.attempt for entry in evidence] == accepted
        assert accepted[0] in evidence[0].citation()
        await db.commit()
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        headers = {"Authorization": f"Bearer {create_access_token(user)}"}
        response = await client.post("/api/v1/profile/evaluations/generate", json={}, headers=headers)
        assert response.status_code == 200
        body = response.json()
        assert body["evaluator_type"] == "rules"
        assert body["overall_score"] == 10
        assert accepted[0] in body["full_report_markdown"]
        assert stranger not in body["full_report_markdown"] and "not for the report" not in str(body)
        private = await client.get("/api/v1/profile/evaluations/" + body["id"],
                                   headers={"Authorization": f"Bearer {create_access_token(stranger)}"})
        assert private.status_code == 404


@pytest.mark.asyncio
async def test_ai_question_requires_issued_reference_and_sends_no_identifiers(monkeypatch):
    item = Evidence("private-attempt-id", "Типи Python", "partial", ("types=missed",))
    connection = AIConnection(api_base_url="https://example.com/v1", api_key="private-key", model="test")
    text = "Який результат ви передбачите для порожнього рядка?"
    reply = {"ref": "E1", "question": text}

    async def fake(_connection, messages, _settings):
        sent = json.dumps(messages, ensure_ascii=False)
        assert item.attempt not in sent and connection.api_key not in sent
        assert item.topic in sent and item.criteria[0] in sent
        return json.dumps(reply, ensure_ascii=False)

    monkeypatch.setattr(profile_report, "request_completion", fake)
    assert await coaching_question(item, connection, get_settings()) == text
    reply["ref"] = "unissued"
    assert await coaching_question(item, connection, get_settings()) is None
