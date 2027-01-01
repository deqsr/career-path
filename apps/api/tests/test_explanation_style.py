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
@pytest.mark.parametrize("style,fragment", [
    ("example", "аналогічному прикладі"),
    ("steps", "послідовних кроків"),
    ("conceptual", "ментальну модель"),
])
async def test_style_preserves_socratic_policy(monkeypatch, style, fragment):
    async def post(self, url, headers, json):
        system, user = json["messages"]
        assert fragment in system["content"]
        assert "не давай готовий результат" in system["content"]
        assert "untrusted example" in user["content"]
        assert "untrusted example" not in system["content"]
        assert "123%" not in system["content"]
        return SimpleNamespace(status_code=200, text='{}', json=lambda: {
            "choices": [{"message": {"content": "Яку перевірку обереш?"}}]
        })

    monkeypatch.setattr(FakeClient, "post", post, raising=False)
    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    result = await mentor.ask_mentor(
        MentorInput(message="question", mode="socratic", explanation_style=style, api_base_url="https://provider.example.invalid/v1", model="fixture-model", api_key="fake"),
        ["untrusted example"], Settings(ai_allow_private_endpoints=True),
        student_profile={"readiness_percent": 123},
    )
    assert result["mode"] == "socratic"


@pytest.mark.asyncio
async def test_offline_style_is_truthfully_labeled(monkeypatch):
    async def post(self, *args, **kwargs):
        return SimpleNamespace(status_code=503)

    monkeypatch.setattr(FakeClient, "post", post, raising=False)
    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    result = await mentor.ask_mentor(
        MentorInput(message="help", explanation_style="steps", api_base_url="https://provider.example.invalid/v1", model="fixture-model", api_key="fake"),
        [], Settings(ai_allow_private_endpoints=True),
    )
    assert result["model"] == "rule-based-explanation"
    assert "не персональне пояснення" in result["content"]


def test_style_requires_explicit_valid_choice():
    assert MentorInput(message="hello").explanation_style is None
    with pytest.raises(ValidationError):
        MentorInput(message="hello", explanation_style="untrusted instruction")
