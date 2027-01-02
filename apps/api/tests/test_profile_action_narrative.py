import json
from uuid import uuid4

import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes import profile
from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app
from app.services import profile_report
from app.services.profile_report import Evidence


@pytest.mark.asyncio
async def test_action_narrative_is_explicit_validated_and_never_changes_evidence(monkeypatch):
    user_id = str(uuid4())
    calls = []
    evidence = [Evidence("private-attempt", "Типи Python", "partial", ("types=missed",))]
    predict = "Який результат передбачите для нового порожнього рядка?"
    verify = "Як перевірите цей прогноз на окремому прикладі?"
    reply = {"ref": "E1", "predict": predict, "verify": verify}

    async def recent(_session, user):
        assert user == user_id
        return evidence

    async def fake_gateway(connection, messages, _settings):
        sent = json.dumps(messages, ensure_ascii=False)
        assert "private-attempt" not in sent and "private-note" not in sent and user_id not in sent
        assert connection.api_key not in sent
        calls.append(messages)
        return json.dumps(reply, ensure_ascii=False)

    monkeypatch.setattr(profile, "recent_evidence", recent)
    monkeypatch.setattr(profile_report, "request_completion", fake_gateway)
    monkeypatch.setattr(get_settings(), "retention_enabled", True)
    body = {"focus_notes": "private-note", "ai_report_kind": "action_narrative"}
    connection = {"api_base_url": "https://example.com/v1", "model": "test", "api_key": "private-key"}
    headers = {"Authorization": f"Bearer {create_access_token(user_id)}"}
    url = "/api/v1/profile/evaluations/generate"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        rules = (await client.post(url, headers=headers, json=body)).json()
        assert not calls and rules["evaluator_type"] == "rules"
        body["ai_connection"] = connection
        accepted = (await client.post(url, headers=headers, json=body)).json()
        assert accepted["evaluator_type"] == "hybrid"
        assert [step["desc"] for step in accepted["action_plan"]] == [predict, verify]
        assert accepted["summary"] == rules["summary"]
        assert accepted["overall_score"] == rules["overall_score"]
        assert accepted["bottlenecks"] == rules["bottlenecks"]
        assert "private-attempt" in accepted["full_report_markdown"]
        reply["ref"] = "E9"
        fallback = (await client.post(url, headers=headers, json=body)).json()
        assert fallback["evaluator_type"] == "rules" and fallback["action_plan"] == rules["action_plan"]
        reply["ref"] = "E1"
        reply["score"] = 10
        fallback = (await client.post(url, headers=headers, json=body)).json()
        assert fallback["evaluator_type"] == "rules"
        # Existing clients still explicitly ask for the one-question variant.
        reply.clear()
        reply.update({"ref": "E1", "question": predict})
        body.pop("ai_report_kind")
        default = (await client.post(url, headers=headers, json=body)).json()
        assert default["evaluator_type"] == "hybrid"
        assert [step["desc"] for step in default["action_plan"]] == [predict]
        assert len(calls) == 4
