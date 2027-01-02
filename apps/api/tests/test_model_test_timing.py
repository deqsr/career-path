import json

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes import ai_connection
from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app
from app.services.ai_gateway import request_completion


@pytest.mark.asyncio
async def test_success_receipt_times_entire_server_request_including_same_model_retry(monkeypatch):
    # Simulate elapsed time inside the real gateway without wall-clock sleeps.
    clock = 0
    calls = 0

    def handler(request):
        nonlocal clock, calls
        clock += 125_000_000
        calls += 1
        if calls % 2 == 1:
            return httpx.Response(503)
        prompt = json.loads(request.content)["messages"][0]["content"]
        response = '{"ok":true}' if "exactly" in prompt else '{"line":2,"input":100,"expected":true,"actual":false,"operator":">="}'
        return httpx.Response(200, json={"choices": [{"message": {"content": response}}]})

    async def mock_gateway(connection, messages, settings, **kwargs):
        return await request_completion(connection, messages, settings,
                                        transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(ai_connection, "perf_counter_ns", lambda: clock)
    monkeypatch.setattr(ai_connection, "request_completion", mock_gateway)
    monkeypatch.setattr(get_settings(), "ai_allow_private_endpoints", False)
    headers = {"Authorization": f"Bearer {create_access_token('timing-test')}"}
    body = {"api_base_url": "https://8.8.8.8/v1", "api_key": "private-key", "model": "chosen"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        for endpoint in ("/ai/connection/preflight", "/ai/review-benchmark"):
            response = await client.post("/api/v1" + endpoint, headers=headers, json=body)
            assert response.status_code == 200
            result = response.json()
            assert result["server_elapsed_ms"] == 250
            assert "tokens" not in result and "cost" not in result
    assert calls == 4
