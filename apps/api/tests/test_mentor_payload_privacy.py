import json
from types import SimpleNamespace

import pytest
from fastapi import HTTPException

from app.api.routes import mentor as route


class RequestFixture:
    def __init__(self, body):
        self.body = body

    async def stream(self):
        yield self.body


@pytest.mark.asyncio
async def test_malformed_credential_or_payload_not_returned():
    body = json.dumps({"message": "private fixture", "api_key": "synthetic-key" * 100}).encode()
    with pytest.raises(HTTPException) as result:
        await route._mentor_payload(RequestFixture(body))
    assert result.value.status_code == 422
    assert "synthetic-key" not in str(result.value.detail)
    assert "private fixture" not in str(result.value.detail)


@pytest.mark.asyncio
async def test_no_byo_payload_is_valid_without_contact():
    payload = await route._mentor_payload(RequestFixture(b'{"message":"help"}'))
    assert not route.has_explicit_connection(payload)


@pytest.mark.asyncio
async def test_unconfigured_route_returns_help_without_retrieval(monkeypatch):
    from app.core.config import Settings

    class SessionFixture:
        def __init__(self):
            self.conversation = SimpleNamespace(messages=[])
            self.committed = False

        async def scalar(self, _query):
            return self.conversation

        def add(self, _row):
            pass

        async def commit(self):
            self.committed = True

    async def no_retrieval(*args, **kwargs):
        pytest.fail("Unconfigured mentor must not perform retrieval")

    monkeypatch.setattr(route, "enforce_rate_limit", lambda *args, **kwargs: None)
    monkeypatch.setattr(route, "get_settings", lambda: Settings(ai_allow_private_endpoints=False))
    monkeypatch.setattr(route, "retrieve_context", no_retrieval)
    session = SessionFixture()
    result = await route.mentor_message(RequestFixture(b'{"message":"help","response_locale":"en"}'), "fixture-user", session)
    assert result["response_kind"] == "rule_based"
    assert "No model connection" in result["content"]
    assert "not an analysis" in result["content"]
    assert session.committed and len(session.conversation.messages) == 2
    assert "api_key" not in str(session.conversation.messages)
