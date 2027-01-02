import pytest

from app.api.schemas import MentorInput
from app.core.config import Settings
from app.services import mentor


@pytest.mark.asyncio
async def test_unconfigured_mentor_does_not_contact_provider(monkeypatch):
    async def no_endpoint(*args, **kwargs):
        pytest.fail("An unconfigured request must not resolve an AI endpoint")

    monkeypatch.setattr(mentor, "_mentor_endpoint", no_endpoint)
    for payload in (
        MentorInput(message="error"),
        MentorInput(message="error", api_base_url="https://provider.example.invalid/v1", model="x", api_key=""),
        MentorInput(message="error", api_key="fixture-only"),
    ):
        result = await mentor.ask_mentor(payload, [], Settings(ai_allow_private_endpoints=False))
        assert result["response_kind"] == "rule_based"
        assert result["fallback_reason"] == "unconfirmed"
        assert "не налаштовано" in result["content"]
        assert "не аналіз" in result["content"]
        assert "response_locale_requested" not in result


@pytest.mark.asyncio
async def test_policy_rejection_returns_rule_based_without_transport(monkeypatch):
    def no_client(*args, **kwargs):
        pytest.fail("A rejected configuration must not create a provider transport")

    monkeypatch.setattr(mentor.httpx, "AsyncClient", no_client)
    payload = MentorInput(
        message="help", api_base_url="http://localhost:20128/v1", model="fixture-model",
        api_key="synthetic-key", response_locale="en",
    )
    result = await mentor.ask_mentor(payload, [], Settings(ai_allow_private_endpoints=False))
    assert result["response_kind"] == "rule_based"
    assert result["fallback_reason"] == "unconfirmed"
    assert "not an analysis" in result["content"]


@pytest.mark.asyncio
async def test_configured_default_mode_uses_shared_policy_and_no_private_progress(monkeypatch):
    from types import SimpleNamespace

    calls = []

    async def policy(connection, settings):
        calls.append("policy")
        return "https://provider.example.invalid/v1"

    class FakeClient:
        def __init__(self, *args, **kwargs):
            assert kwargs["follow_redirects"] is False
            assert kwargs["trust_env"] is False

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, headers, json):
            calls.append("completion")
            system, user = json["messages"]
            assert "private progress fixture" not in str(json)
            assert "123%" not in str(json)
            assert "course fixture" not in system["content"]
            assert "course fixture" in user["content"]
            assert "learner question" in user["content"]
            return SimpleNamespace(status_code=200, text='{}', json=lambda: {
                "choices": [{"message": {"content": "Fixture reply"}}]
            })

    monkeypatch.setattr(mentor, "_validated_base_url", policy)
    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    payload = MentorInput(message="learner question", api_base_url="https://provider.example.invalid/v1",
                          model="fixture-model", api_key="synthetic-key")
    result = await mentor.ask_mentor(payload, ["course fixture"], Settings(ai_allow_private_endpoints=False),
                                     student_profile={"readiness_percent": 123, "weakest_module": "private progress fixture"})
    assert result["content"] == "Fixture reply"
    assert calls == ["policy", "completion"]


@pytest.mark.asyncio
async def test_local_configured_fixture_remains_permitted_in_development(monkeypatch):
    from types import SimpleNamespace

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, *args, **kwargs):
            return SimpleNamespace(status_code=200, text='{}', json=lambda: {
                "choices": [{"message": {"content": "Fixture reply"}}]
            })

    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    payload = MentorInput(message="help", api_base_url="http://localhost:20128/v1",
                          model="fixture-model", api_key="synthetic-key")
    result = await mentor.ask_mentor(payload, [], Settings(ai_allow_private_endpoints=True))
    assert result["model"] == "fixture-model"
