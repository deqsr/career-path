"""An explicit pasted response uses the authored rubric without a provider."""

import json

import pytest
from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient

from app.api.routes import ai_connection
from app.core.security import current_user_id
from app.services.model_review_benchmark import CASE, MUTATION_CASE, grade_synthetic_review

URL = "/ai/review-benchmark/evaluate-pasted"


@pytest.mark.asyncio
async def test_pasted_response_uses_same_rubric_and_never_returns_raw_text(monkeypatch):
    async def unexpected(*args, **kwargs):
        pytest.fail("Pasted evaluation must not call a provider")

    monkeypatch.setattr(ai_connection, "request_completion", unexpected)
    app = FastAPI()
    app.include_router(ai_connection.router)
    app.dependency_overrides[current_user_id] = lambda: "fixture-owner"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        samples = [
            (CASE["case_id"], {"line": 2, "input": 100, "expected": True,
                               "actual": False, "operator": ">="}),
            (MUTATION_CASE["case_id"], {"line": 1, "first": 1, "second": 9,
                                        "expected": 1, "shared_default": True}),
        ]
        for case_id, sample in samples:
            response = json.dumps({**sample, "private_fixture": "fixture-not-for-echo"})
            result = await client.post(URL, params={"case_id": case_id, "locale": "uk"},
                                       json={"response": response})
            assert result.status_code == 200
            assert result.json() == {**grade_synthetic_review(response, case_id),
                                     "evaluation_kind": "deterministic_pasted_response",
                                     "provider_called": False, "learning_credit": False,
                                     "rubric_locale": "en"}
            assert "fixture-not-for-echo" not in result.text
            assert "server_elapsed_ms" not in result.json()


@pytest.mark.asyncio
async def test_pasted_response_rejects_invalid_body_case_locale_and_size_without_echo(monkeypatch):
    async def unexpected(*args, **kwargs):
        pytest.fail("Invalid pasted evaluation must not call a provider")

    monkeypatch.setattr(ai_connection, "request_completion", unexpected)
    app = FastAPI()
    app.include_router(ai_connection.router)
    app.dependency_overrides[current_user_id] = lambda: "fixture-owner"
    async with AsyncClient(transport=ASGITransport(app=app), base_url="http://test") as client:
        for payload in ({"response": "raw-sensitive-marker"}, {"response": "x" * 513},
                        {"response": "{}" * 3000}, {"response": 1},
                        {"response": "{}", "extra": "raw-sensitive-marker"}, {}):
            result = await client.post(URL, json=payload)
            assert result.status_code == 422
            assert result.json() == {"detail": {"code": "invalid_pasted_response"}}
            assert "raw-sensitive-marker" not in result.text
        assert (await client.post(URL, params={"case_id": "missing"},
                                  json={"response": "{}"})).status_code == 404
        result = await client.post(URL, params={"locale": "raw-sensitive-marker"},
                                   json={"response": "{}"})
        assert result.status_code == 422
        assert result.json() == {"detail": {"code": "unsupported_locale"}}
        assert "raw-sensitive-marker" not in result.text
