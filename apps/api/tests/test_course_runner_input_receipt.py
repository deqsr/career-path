"""Optional runner receipts identify input; they do not verify correctness."""

import hashlib
import json
from types import SimpleNamespace

import httpx
import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.routes import mentor
from app.api.schemas import RunCodeInput
from app.core.security import current_user_id
from app.services import sandbox_transport


@pytest.mark.asyncio
async def test_optional_receipt_hashes_exact_forwarded_inputs_and_preserves_default(monkeypatch):
    sent = []

    def handler(request):
        body = json.loads(request.content)
        sent.append(body)
        return httpx.Response(200, json={
            "status": "ok", "stdout": "fixture", "stderr": "", "exit_code": 0,
        })

    monkeypatch.setattr(mentor, "enforce_rate_limit", lambda *args, **kwargs: None)
    monkeypatch.setattr(mentor, "get_settings", lambda: SimpleNamespace(sandbox_shared_token="fixture"))
    monkeypatch.setattr(sandbox_transport, "sandbox_client", lambda *args, **kwargs:
                        httpx.AsyncClient(transport=httpx.MockTransport(handler), base_url="http://sandbox"))
    first = RunCodeInput(code="print('Привіт')\n", stdin="")
    default = await mentor.run_code(first, "owner")
    assert default == {"status": "success", "stdout": "fixture", "stderr": "", "exit_code": 0}
    for payload in (first, RunCodeInput(code=" ", stdin="дані\n"),
                    RunCodeInput(code=first.code + "\n", stdin="")):
        result = await mentor.run_code(payload, "owner", receipt=True)
        assert sent[-1] == payload.model_dump()
        assert result == {
            **default,
            "submitted_code_sha256": hashlib.sha256(sent[-1]["code"].encode("utf-8")).hexdigest(),
            "submitted_stdin_sha256": hashlib.sha256(sent[-1]["stdin"].encode("utf-8")).hexdigest(),
            "runner_response_received": True,
        }


@pytest.mark.asyncio
@pytest.mark.parametrize("status, http_status, expected", [
    ("error", 200, True), ("timeout", 200, True), ("unknown", 200, False),
    ("error", 503, False),
])
async def test_receipt_received_is_not_success_or_verification(monkeypatch, status, http_status, expected):
    monkeypatch.setattr(mentor, "enforce_rate_limit", lambda *args, **kwargs: None)
    monkeypatch.setattr(mentor, "get_settings", lambda: SimpleNamespace(sandbox_shared_token="fixture"))
    monkeypatch.setattr(sandbox_transport, "sandbox_client", lambda *args, **kwargs:
                        httpx.AsyncClient(transport=httpx.MockTransport(
                            lambda request: httpx.Response(http_status, json={
                                "status": status, "stdout": "", "stderr": "", "exit_code": 1,
                                "submitted_code_sha256": "untrusted",
                            })), base_url="http://sandbox"))
    result = await mentor.run_code(RunCodeInput(code="pass"), "owner", receipt=True)
    assert result["runner_response_received"] is expected
    assert result["submitted_code_sha256"] == hashlib.sha256(b"pass").hexdigest()
    assert result["status"] == (status if http_status == 200 else "runner_unavailable")


@pytest.mark.asyncio
async def test_receipt_transport_failure_and_empty_code_validation(monkeypatch):
    calls = []

    def unavailable(*args, **kwargs):
        calls.append(True)
        raise httpx.ConnectError("fixture-private-failure")

    monkeypatch.setattr(mentor, "enforce_rate_limit", lambda *args, **kwargs: None)
    monkeypatch.setattr(sandbox_transport, "sandbox_client", unavailable)
    app = FastAPI()
    app.include_router(mentor.router)
    app.dependency_overrides[current_user_id] = lambda: "owner"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        missing = await client.post("/mentor/run-code?receipt=true", json={"code": ""})
        assert missing.status_code == 422 and not calls
        result = (await client.post("/mentor/run-code?receipt=true", json={"code": "pass"})).json()
        assert calls == [True]
        assert result["status"] == "runner_unavailable" and result["exit_code"] is None
        assert result["runner_response_received"] is False
        assert result["submitted_code_sha256"] == hashlib.sha256(b"pass").hexdigest()
        assert "fixture-private-failure" not in str(result)
