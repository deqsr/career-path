import json

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes import ai_connection
from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app
from app.services.ai_gateway import request_completion

URL = "/api/v1/ai/connection/preflight"


@pytest.mark.asyncio
async def test_preflight_is_explicit_primary_only_and_does_not_expose_provider_data(monkeypatch):
    calls = []
    response_mode = "valid"

    def handler(request):
        payload = json.loads(request.content)
        calls.append(payload)
        assert request.headers["Authorization"] == "Bearer private-key"
        assert payload["model"] == "primary" and payload["max_tokens"] == 24
        assert payload["messages"] == [{"role": "user", "content": 'Return exactly {"ok":true} as JSON. Nothing else.'}]
        if response_mode == "oversized":
            return httpx.Response(200, content=b"x" * 16384)
        content = '{"ok":true}' if response_mode == "valid" else "private-upstream-content"
        return httpx.Response(200, json={"choices": [{"message": {"content": content}}]})

    async def mock_gateway(connection, messages, settings, **kwargs):
        return await request_completion(connection, messages, settings,
                                        transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(ai_connection, "request_completion", mock_gateway)
    monkeypatch.setattr(get_settings(), "ai_allow_private_endpoints", False)
    body = {"api_base_url": "https://8.8.8.8/v1", "api_key": "private-key",
            "model": "primary", "fallback_models": ["never-call"]}
    headers = {"Authorization": f"Bearer {create_access_token('preflight-test')}"}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.post(URL, json=body)).status_code == 401
        assert not calls
        invalid = await client.post(URL, json={**body, "api_key": "secret\nkey"}, headers=headers)
        assert invalid.status_code == 422 and "secret" not in invalid.text
        private = await client.post(URL, json={**body, "api_base_url": "http://127.0.0.1/v1"}, headers=headers)
        assert private.status_code == 503 and not calls
        result = await client.post(URL, json=body, headers=headers)
        receipt = result.json()
        elapsed = receipt.pop("server_elapsed_ms")
        assert type(elapsed) is int and elapsed >= 0
        assert receipt == {"status": "ok", "capability": "json_completion", "model_selection": "primary"}
        assert len(calls) == 1
        response_mode = "invalid"
        result = await client.post(URL, json=body, headers=headers)
        assert result.status_code == 503 and "private-upstream" not in result.text
        response_mode = "oversized"
        result = await client.post(URL, json=body, headers=headers)
        assert result.status_code == 503
        assert all(call["model"] != "never-call" for call in calls)
