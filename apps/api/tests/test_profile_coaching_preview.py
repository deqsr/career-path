"""Profile preview mirrors the optional provider metadata without calling it."""

import json
from types import SimpleNamespace

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.routes import profile
from app.api.schemas.retention import AIConnection
from app.core.security import current_user_id
from app.db.session import get_session
from app.services import profile_report
from app.services.profile_report import Evidence


@pytest.mark.asyncio
async def test_preview_shares_exact_coaching_metadata_with_both_prompt_modes(monkeypatch):
    evidence = [
        Evidence("private-correct-attempt", "Types", "correct", ("result=met",)),
        Evidence("private-partial-attempt", "Queues", "partial", ("order=missed",)),
    ]
    calls = []

    async def recent(session, user_id):
        assert user_id == "fixture-owner"
        return evidence

    async def complete(connection, messages, settings):
        calls.append(json.loads(messages[1]["content"]))
        return json.dumps({"ref": "E1", "question": "How can you verify the queue order?",
                           }) if len(calls) == 1 else json.dumps({
                               "ref": "E1", "predict": "Which item do you predict comes first?",
                               "verify": "How can you verify the predicted ordering?",
                           })

    monkeypatch.setattr(profile, "recent_evidence", recent)
    monkeypatch.setattr(profile, "get_settings", lambda: SimpleNamespace(retention_enabled=True))
    monkeypatch.setattr(profile_report, "request_completion", complete)
    app = FastAPI()
    app.include_router(profile.router)
    app.dependency_overrides[current_user_id] = lambda: "fixture-owner"
    app.dependency_overrides[get_session] = lambda: None
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        response = await client.get("/profile/evaluation-preview")
    assert response.status_code == 200
    body = response.json()
    metadata = {"ref": "E1", "topic": "Queues", "verdict": "partial", "criteria": ["order=missed"]}
    assert body == {"retention_enabled": True, "evidence_count": 2, "coaching_metadata": metadata,
                    "snapshot": True}
    assert not calls and "private-" not in response.text
    connection = AIConnection(api_base_url="https://provider.example.invalid/v1",
                              model="fixture", api_key="synthetic-key")
    assert await profile_report.coaching_question(evidence[1], connection, None)
    assert await profile_report.coaching_action_narrative(evidence[1], connection, None)
    assert calls == [metadata, metadata]


@pytest.mark.asyncio
async def test_disabled_and_empty_preview_do_not_invent_focus(monkeypatch):
    async def unavailable(*args):
        pytest.fail("Disabled retention must not query evidence")

    monkeypatch.setattr(profile, "get_settings", lambda: SimpleNamespace(retention_enabled=False))
    monkeypatch.setattr(profile, "recent_evidence", unavailable)
    assert await profile.preview_evaluation("owner", None) == {
        "retention_enabled": False, "evidence_count": 0,
        "coaching_metadata": None, "snapshot": True,
    }

    async def empty(*args):
        return []

    monkeypatch.setattr(profile, "get_settings", lambda: SimpleNamespace(retention_enabled=True))
    monkeypatch.setattr(profile, "recent_evidence", empty)
    assert await profile.preview_evaluation("owner", None) == {
        "retention_enabled": True, "evidence_count": 0,
        "coaching_metadata": None, "snapshot": True,
    }
