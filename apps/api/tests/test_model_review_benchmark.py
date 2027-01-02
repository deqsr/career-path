import json

import httpx
import pytest
from httpx import ASGITransport, AsyncClient

from app.api.routes import ai_connection
from app.core.config import get_settings
from app.core.security import create_access_token
from app.main import app
from app.services.ai_gateway import request_completion

URL = "/api/v1/ai/review-benchmark"


@pytest.mark.asyncio
async def test_synthetic_model_review_uses_fixed_case_and_factual_rubric(monkeypatch):
    calls = []
    result = {"line": 2, "input": 100, "expected": True, "actual": False, "operator": ">="}

    def handler(request):
        payload = json.loads(request.content)
        calls.append(payload)
        assert payload["model"] == "chosen" and payload["max_tokens"] == 96
        assert "free_delivery(total)" in payload["messages"][0]["content"]
        assert "private" not in payload["messages"][0]["content"]
        return httpx.Response(200, json={"choices": [{"message": {"content": json.dumps(result)}}]})

    async def mock_gateway(connection, messages, settings, **kwargs):
        return await request_completion(connection, messages, settings,
                                        transport=httpx.MockTransport(handler), **kwargs)

    monkeypatch.setattr(ai_connection, "request_completion", mock_gateway)
    monkeypatch.setattr(get_settings(), "ai_allow_private_endpoints", False)
    headers = {"Authorization": f"Bearer {create_access_token('benchmark-test')}"}
    body = {"api_base_url": "https://8.8.8.8/v1", "api_key": "private-key",
            "model": "chosen", "fallback_models": ["unused"]}
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        assert (await client.post(URL, json=body)).status_code == 401
        preview = await client.get(URL, headers=headers)
        assert preview.status_code == 200 and preview.json()["case_id"] == "delivery-boundary-v1"
        assert not calls
        rejected = await client.post(URL, headers=headers, json={**body, "api_base_url": "http://127.0.0.1/v1"})
        assert rejected.status_code == 503 and not calls
        answer = await client.post(URL, headers=headers, json=body)
        assert answer.status_code == 200
        assert answer.json()["met_count"] == answer.json()["check_count"] == 5
        assert answer.json()["executed"] is False
        result.update({"input": 99, "expected": 1, "output": "private provider text"})
        answer = await client.post(URL, headers=headers, json=body)
        assert answer.json()["met_count"] == 2 and "private" not in answer.text
        assert len(calls) == 2
