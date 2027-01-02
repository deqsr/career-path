"""Only known isolated runner validation rejections are code failures."""

import hashlib
from types import SimpleNamespace

import httpx
import pytest

from app.api.routes import mentor
from app.api.schemas import RunCodeInput
from app.services import sandbox_transport


@pytest.mark.asyncio
@pytest.mark.parametrize("detail, expected_message", [
    ("Синтаксична помилка: fixture-private-detail",
     "Код відхилено через синтаксичну помилку. Виконання не почалося."),
    ("Цей модуль недоступний у навчальному sandbox.",
     "Код не відповідає правилам навчального sandbox. Виконання не почалося."),
])
async def test_recognized_runner_rejection_is_error_without_execution(monkeypatch, detail, expected_message):
    monkeypatch.setattr(mentor, "enforce_rate_limit", lambda *args, **kwargs: None)
    monkeypatch.setattr(mentor, "get_settings", lambda: SimpleNamespace(sandbox_shared_token="fixture"))
    monkeypatch.setattr(sandbox_transport, "sandbox_client", lambda *args, **kwargs:
                        httpx.AsyncClient(transport=httpx.MockTransport(
                            lambda request: httpx.Response(422, json={"detail": detail})),
                            base_url="http://sandbox"))
    payload = RunCodeInput(code="fixture")
    default = await mentor.run_code(payload, "owner")
    assert default == {
        "status": "error", "stdout": "", "stderr": expected_message, "exit_code": None,
    }
    receipt = await mentor.run_code(payload, "owner", receipt=True)
    assert receipt == {**default, "runner_response_received": True,
                       "submitted_code_sha256": hashlib.sha256(b"fixture").hexdigest(),
                       "submitted_stdin_sha256": hashlib.sha256(b"").hexdigest()}
    assert "fixture-private-detail" not in str(receipt)


@pytest.mark.asyncio
@pytest.mark.parametrize("http_status, body", [
    (422, {"detail": "unknown private detail"}),
    (422, {"detail": [{"type": "fixture", "input": "private"}]}),
    (422, {"detail": "Синтаксична помилка: private", "unexpected": True}),
    (422, None),
    (503, {"detail": "Синтаксична помилка: private"}),
])
async def test_unknown_runner_response_still_fails_closed(monkeypatch, http_status, body):
    monkeypatch.setattr(mentor, "enforce_rate_limit", lambda *args, **kwargs: None)
    monkeypatch.setattr(mentor, "get_settings", lambda: SimpleNamespace(sandbox_shared_token="fixture"))
    monkeypatch.setattr(sandbox_transport, "sandbox_client", lambda *args, **kwargs:
                        httpx.AsyncClient(transport=httpx.MockTransport(
                            lambda request: httpx.Response(http_status, json=body)
                            if body is not None else httpx.Response(http_status, text="not-json-private")),
                            base_url="http://sandbox"))
    result = await mentor.run_code(RunCodeInput(code="fixture"), "owner", receipt=True)
    assert result["status"] == "runner_unavailable"
    assert result["runner_response_received"] is False and result["exit_code"] is None
    assert "private" not in str(result)
