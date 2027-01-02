"""Do not spend retrieval work on rejected mentor connections."""

import json
from types import SimpleNamespace

import pytest

from app.api.routes import mentor as route
from app.core.config import Settings
from app.services import mentor


class RequestFixture:
    async def stream(self):
        yield json.dumps({
            "message": "fixture question", "model": "fixture-model",
            "api_base_url": "https://provider.example.invalid/v1",
            "api_key": "synthetic-key", "response_locale": "en",
        }).encode()


class SessionFixture:
    def __init__(self):
        self.conversation = SimpleNamespace(messages=[])

    async def scalar(self, _query):
        return self.conversation

    def add(self, _row):
        pass

    async def commit(self):
        pass


@pytest.mark.asyncio
@pytest.mark.parametrize("outcomes, expected", [
    ([None], ["policy"]),
    (["https://provider.example.invalid/v1", None], ["policy", "retrieval", "policy"]),
    (["https://provider.example.invalid/v1"] * 2, ["policy", "retrieval", "policy", "completion"]),
])
async def test_retrieval_runs_only_after_policy_and_rechecks_before_provider(monkeypatch, outcomes, expected):
    events = []

    async def policy(_payload, _settings):
        events.append("policy")
        return outcomes.pop(0)

    async def retrieve(_session, query, _model):
        events.append("retrieval")
        assert "fixture question" in query
        return ["authored fixture context"]

    class FakeClient:
        def __init__(self, *args, **kwargs):
            assert kwargs["follow_redirects"] is False and kwargs["trust_env"] is False

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, _url, headers, json):
            events.append("completion")
            assert "authored fixture context" in json["messages"][1]["content"]
            assert "authored fixture context" not in json["messages"][0]["content"]
            return SimpleNamespace(status_code=200, text="{}", json=lambda: {
                "choices": [{"message": {"content": "Fixture reply"}}],
            })

    monkeypatch.setattr(mentor, "_mentor_endpoint", policy)
    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    monkeypatch.setattr(route, "retrieve_context", retrieve)
    monkeypatch.setattr(route, "get_settings", lambda: Settings(ai_allow_private_endpoints=False))
    monkeypatch.setattr(route, "enforce_rate_limit", lambda *args, **kwargs: None)
    result = await route.mentor_message(RequestFixture(), "fixture-user", SessionFixture())
    assert events == expected and not outcomes
    if "completion" in expected:
        assert result["content"] == "Fixture reply"
    else:
        assert result["response_kind"] == "rule_based"
        assert "not an analysis" in result["content"]
