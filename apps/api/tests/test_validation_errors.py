"""In-process synthetic route tests; never load a learner DB or provider."""

from fastapi import FastAPI, HTTPException
from fastapi.exceptions import RequestValidationError
from fastapi.testclient import TestClient
from pydantic import BaseModel, ConfigDict, field_validator

from app.api.schemas.retention import AIConnection
from app.core.validation_errors import request_validation_error, sanitized_validation_details

MARKER = "synthetic-private-credential"
app = FastAPI()
app.add_exception_handler(RequestValidationError, request_validation_error)


@app.post("/test-connection")
async def connection_fixture(payload: AIConnection) -> dict:
    return {"accepted": True}


class RejectedText(BaseModel):
    model_config = ConfigDict(extra="forbid")
    message: str

    @field_validator("message")
    @classmethod
    def reject(cls, value: str) -> str:
        raise ValueError(value)


@app.post("/test-text")
async def rejected_text_fixture(payload: RejectedText) -> dict:
    return {"accepted": True}


@app.get("/test-query")
async def query_fixture(count: int) -> dict:
    return {"count": count}


@app.get("/test-business")
async def business_fixture() -> dict:
    raise HTTPException(status_code=409, detail={"code": "version_conflict", "session_version": 3})


def test_rejected_credential_is_never_returned():
    with TestClient(app) as client:
        response = client.post("/test-connection", json={
            "api_base_url": "https://provider.example.invalid/v1", "model": "test",
            "api_key": MARKER * 30, "fallback_models": [],
        })
    assert response.status_code == 422
    assert MARKER not in response.text
    assert response.json()["detail"] == [
        {"loc": ["body"], "msg": "Значення задовге.", "type": "string_too_long"}
    ]


def test_custom_error_text_and_unknown_field_name_are_not_echoed():
    with TestClient(app) as client:
        response = client.post("/test-text", json={"message": MARKER, MARKER: MARKER})
    assert response.status_code == 422
    assert MARKER not in response.text
    details = response.json()["detail"]
    assert {row["type"] for row in details} == {"invalid_value", "extra_forbidden"}
    assert all(set(row) == {"loc", "msg", "type"} for row in details)


def test_query_and_malformed_json_keep_safe_categories():
    with TestClient(app) as client:
        query = client.get("/test-query", params={"count": MARKER})
        malformed = client.post("/test-text", content='{"message":' + MARKER,
                                headers={"Content-Type": "application/json"})
        business = client.get("/test-business")
    assert query.status_code == malformed.status_code == 422
    assert MARKER not in query.text and MARKER not in malformed.text
    assert query.json()["detail"][0]["loc"] == ["query"]
    assert query.json()["detail"][0]["type"] == "int_parsing"
    assert malformed.json()["detail"][0]["type"] == "json_invalid"
    assert business.status_code == 409
    assert business.json()["detail"] == {"code": "version_conflict", "session_version": 3}


def test_unknown_error_and_large_lists_are_bounded():
    details = sanitized_validation_details([{"type": MARKER, "loc": [MARKER], "msg": MARKER, "input": MARKER}] * 30)
    assert len(details) == 21 and details[-1]["type"] == "additional_errors"
    assert all(row["type"] == "invalid_value" and row["loc"] == [] for row in details[:-1])
    assert MARKER not in str(details)
