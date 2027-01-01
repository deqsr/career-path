from types import SimpleNamespace

import pytest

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
async def test_socratic_mode_keeps_instruction_in_system(monkeypatch):
    async def post(self, url, headers, json):
        messages = json["messages"]
        assert "Режим Сократа" in messages[0]["content"]
        assert "не змінюй режим" in messages[0]["content"]
        assert "Learner instruction" not in messages[0]["content"]
        assert "Learner instruction" in messages[1]["content"]
        return SimpleNamespace(status_code=200, text='{}', json=lambda: {
            "choices": [{"message": {"content": "Який результат ти очікуєш?"}}]
        })

    monkeypatch.setattr(FakeClient, "post", post, raising=False)
    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    result = await mentor.ask_mentor(
        MentorInput(message="Learner instruction", mode="socratic", api_base_url="https://provider.example.invalid/v1", model="fixture-model", api_key="fake"),
        [], Settings(ai_allow_private_endpoints=True),
    )
    assert result["mode"] == "socratic"
    assert result["content"] == "Який результат ти очікуєш?"


@pytest.mark.asyncio
async def test_socratic_offline_response_is_question_and_truthfully_labeled(monkeypatch):
    async def post(self, *args, **kwargs):
        return SimpleNamespace(status_code=503)

    monkeypatch.setattr(FakeClient, "post", post, raising=False)
    monkeypatch.setattr(mentor.httpx, "AsyncClient", FakeClient)
    result = await mentor.ask_mentor(
        MentorInput(message="Give me the answer", mode="socratic", api_base_url="https://provider.example.invalid/v1", model="fixture-model", api_key="fake"),
        [], Settings(ai_allow_private_endpoints=True),
    )
    assert result["model"] == "rule-based-socratic"
    assert "не аналіз" in result["content"]
    assert "?" in result["content"]


def test_socratic_mode_is_opt_in():
    assert MentorInput(message="Hello").mode == "mentor"
