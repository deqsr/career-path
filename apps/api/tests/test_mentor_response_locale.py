from types import SimpleNamespace

import pytest
from pydantic import ValidationError

from app.api.schemas import MentorInput
from app.core.config import Settings
from app.services import mentor


class FakeClient:
    def __init__(self, *args, **kwargs):
        pass

    async def __aenter__(self):
        return self

    async def __aexit__(self, *args):
        pass


@pytest.mark.asyncio
@pytest.mark.parametrize("locale,language", [("en", "English"), ("uk", "Ukrainian")])
async def test_requested_locale_preserves_code_and_socratic_policy(monkeypatch, locale, language):
    async def post(self, url, headers, json):
        system, user = json["messages"]
        assert f"Respond in {language}" in system["content"]
        assert "Відповідай українською." not in system["content"]
        assert "не давай готовий результат" in system["content"]
        assert "quoted evidence verbatim" in system["content"]
        assert "private_fixture" not in system["content"]
        assert "print('привіт')" in user["content"]
        assert "private_fixture" in user["content"]
        return SimpleNamespace(status_code=200, text='{}', json=lambda: {
            "choices": [{"message": {"content": "Fixture reply"}}]
        })

    monkeypatch.setattr(FakeClient, "post", post, raising=False)
    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    result = await mentor.ask_mentor(
        MentorInput(message="question", code="print('привіт')", mode="socratic",
                    explanation_style="steps", response_locale=locale, api_base_url="https://provider.example.invalid/v1", model="fixture-model", api_key="fake"),
        ["private_fixture"], Settings(ai_allow_private_endpoints=True),
    )
    assert result["response_locale_requested"] == locale
    assert result["content"] == "Fixture reply"


@pytest.mark.asyncio
@pytest.mark.parametrize("locale,marker", [("en", "not an analysis"), ("uk", "не аналіз")])
async def test_selected_locale_offline_fallback_is_honest(monkeypatch, locale, marker):
    async def post(self, *args, **kwargs):
        return SimpleNamespace(status_code=503)

    monkeypatch.setattr(FakeClient, "post", post, raising=False)
    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    result = await mentor.ask_mentor(
        MentorInput(message="help", response_locale=locale, mode="socratic",
                    explanation_style="example", api_base_url="https://provider.example.invalid/v1", model="fixture-model", api_key="fake"),
        [], Settings(ai_allow_private_endpoints=True),
    )
    assert result["model"] == "rule-based-socratic"
    assert marker in result["content"] and "?" in result["content"]


def test_response_locale_is_optional_and_validated():
    assert MentorInput(message="hi").response_locale is None
    with pytest.raises(ValidationError):
        MentorInput(message="hi", response_locale="untrusted")
