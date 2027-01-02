import httpx
import pytest

from app.api.schemas import MentorInput
from app.core.config import Settings
from app.services import mentor


@pytest.mark.asyncio
@pytest.mark.parametrize(("outcomes", "expected"), [
    ([401, 403, 401, 403], "authorization_rejected"),
    ([429] * 4, "rate_limited"),
    ([404] * 4, "model_or_endpoint_not_found"),
    ([503] * 4, "provider_unavailable"),
    (["timeout"] * 4, "timeout"),
    (["invalid"] * 4, "invalid_response"),
    ([401, 429, 503, 400], "unconfirmed"),
])
async def test_mentor_fallback_reports_only_consistent_observed_failure(monkeypatch, outcomes, expected):
    calls = []

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, headers, json):
            outcome = outcomes[len(calls)]
            calls.append(json["model"])
            if outcome == "timeout":
                raise httpx.ReadTimeout("private URL and key")
            if outcome == "invalid":
                return httpx.Response(200, content=b"secret upstream response")
            return httpx.Response(outcome, text="secret upstream response")

    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    result = await mentor.ask_mentor(
        MentorInput(message="Explain concept", model="primary", fallback_models=["second"],
                    api_base_url="https://provider.example.invalid/v1", api_key="private-key", response_locale="en", mode="socratic", explanation_style="steps"),
        [], Settings(ai_allow_private_endpoints=True),
    )
    assert result["model"] == "rule-based-socratic"
    assert result["response_kind"] == "rule_based" and result["fallback_reason"] == expected
    assert result["mode"] == "socratic" and result["response_locale_requested"] == "en"
    assert "secret" not in str(result) and "private-key" not in str(result)
    assert calls == ["primary", "primary", "second", "second"]


@pytest.mark.asyncio
async def test_successful_fallback_model_is_not_rule_based_and_default_offline_labeled(monkeypatch):
    calls = []
    succeed = True

    class FakeClient:
        def __init__(self, *args, **kwargs):
            pass

        async def __aenter__(self):
            return self

        async def __aexit__(self, *args):
            pass

        async def post(self, url, headers, json):
            calls.append(json["model"])
            if succeed and json["model"] == "second":
                return httpx.Response(200, json={"choices": [{"message": {"content": "Confirmed response"}}]})
            return httpx.Response(503)

    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    payload = MentorInput(message="Question", model="primary", fallback_models=["second"], api_base_url="https://provider.example.invalid/v1", api_key="private-key")
    settings = Settings(ai_allow_private_endpoints=True)
    result = await mentor.ask_mentor(payload, [], settings)
    assert result["model"] == "second" and "fallback_reason" not in result and "response_kind" not in result
    assert calls == ["primary", "primary", "second"]
    succeed = False
    result = await mentor.ask_mentor(payload, [], settings)
    assert result["model"] == "mentor-pedagogical-engine"
    assert result["response_kind"] == "rule_based" and result["fallback_reason"] == "provider_unavailable"
