"""Explicit, non-mutating connectivity check with no learner data."""

import json
from time import perf_counter_ns

from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError

from app.api.deps import UserId
from app.api.schemas.retention import AIConnection
from app.core.config import get_settings
from app.services.ai_gateway import GatewayUnavailable, request_completion
from app.services.model_review_benchmark import CASE, CASES, grade_synthetic_review, review_prompt

router = APIRouter(tags=["ai"])
_MAX_INPUT_BYTES = 4096
_MESSAGES = {
    "invalid_connection": "Перевірте адресу API, назву моделі та ключ у налаштуваннях.",
    "authorization_rejected": "Провайдер відхилив авторизацію або доступ до моделі. Перевірте ключ і дозволи.",
    "rate_limited": "Провайдер повернув 429. Перевірте квоту або повторіть пізніше.",
    "model_or_endpoint_not_found": "Провайдер повернув 404. Перевірте адресу API та назву моделі.",
    "provider_unavailable": "Провайдер повернув серверну помилку. Повторіть пізніше.",
    "timeout": "Перевірка не вклалася в час очікування. Спробуйте ще раз.",
    "invalid_response": "Модель не повернула очікуваний JSON. Перевірте підтримку структурованих відповідей.",
    "unconfirmed": "Підключення або результат не підтверджено. Перевірте адресу, модель та доступ.",
}


def _diagnostic_error(reason: str, status_code: int = 503) -> HTTPException:
    code = reason if reason in _MESSAGES else "unconfirmed"
    return HTTPException(status_code=status_code, detail={"code": code, "message": _MESSAGES[code]})


def _elapsed_ms(start_ns: int) -> int:
    """Monotonic server handler time, including validation, retry and parsing."""
    return max(0, (perf_counter_ns() - start_ns) // 1_000_000)


async def _selected_connection(request: Request) -> AIConnection:
    # Parse locally: validation error details must never echo a key or URL.
    try:
        raw = bytearray()
        async for chunk in request.stream():
            if len(raw) + len(chunk) > _MAX_INPUT_BYTES:
                raise ValueError("too large")
            raw.extend(chunk)
        connection = AIConnection.model_validate_json(raw)
        if (not connection.model.strip() or not connection.api_key.strip()
                or not connection.api_key.isascii()
                or any(ord(c) < 32 or ord(c) == 127 for c in connection.api_key)
                or connection.api_base_url.query is not None):
            raise ValueError("invalid connection")
    except (ValidationError, ValueError):
        raise _diagnostic_error("invalid_connection", 422) from None

    # The existing bounded gateway preserves private-host policy and redirect
    # refusal; removing fallback models prevents a false primary-model pass.
    return connection.model_copy(update={"fallback_models": []})


@router.post(
    "/ai/connection/preflight",
    openapi_extra={"requestBody": {"required": True, "content": {
        "application/json": {"schema": AIConnection.model_json_schema()}
    }}},
)
async def connection_preflight(request: Request, user_id: str = UserId) -> dict:
    """Check only the selected primary model with a tiny, fixed JSON response."""
    start_ns = perf_counter_ns()
    selected = await _selected_connection(request)
    messages = [{"role": "user", "content": 'Return exactly {"ok":true} as JSON. Nothing else.'}]
    try:
        response = await request_completion(
            selected, messages, get_settings(), max_output_tokens=24, diagnostic=True,
        )
        if len(response) > 128:
            raise ValueError("invalid preflight response")
        parsed = json.loads(response)
        if not isinstance(parsed, dict) or set(parsed) != {"ok"} or parsed["ok"] is not True:
            raise ValueError("invalid preflight response")
    except GatewayUnavailable as exc:
        raise _diagnostic_error(exc.reason) from None
    except ValueError:
        raise _diagnostic_error("invalid_response") from None
    return {"status": "ok", "capability": "json_completion", "model_selection": "primary",
            "server_elapsed_ms": _elapsed_ms(start_ns)}

@router.get("/ai/review-benchmark/cases")
async def list_review_benchmark_cases(user_id: str = UserId) -> dict:
    """Catalog of authored case previews; no provider request."""
    return {"cases": list(CASES.values())}


def _benchmark_case(case_id: str) -> dict:
    if case_id not in CASES:
        raise HTTPException(status_code=404, detail="Зразок не знайдено")
    return CASES[case_id]


@router.get("/ai/review-benchmark")
async def get_review_benchmark(case_id: str = CASE["case_id"], user_id: str = UserId) -> dict:
    """Show the fixed synthetic case and rubric without any provider call."""
    return _benchmark_case(case_id)


@router.post(
    "/ai/review-benchmark",
    openapi_extra={"requestBody": {"required": True, "content": {
        "application/json": {"schema": AIConnection.model_json_schema()}
    }}},
)
async def run_review_benchmark(request: Request, case_id: str = CASE["case_id"], user_id: str = UserId) -> dict:
    """One explicitly requested sample for the selected primary model."""
    start_ns = perf_counter_ns()
    _benchmark_case(case_id)
    selected = await _selected_connection(request)
    try:
        content = await request_completion(
            selected, review_prompt(case_id), get_settings(), max_output_tokens=96, diagnostic=True,
        )
        result = grade_synthetic_review(content, case_id)
        return {**result, "server_elapsed_ms": _elapsed_ms(start_ns)}
    except GatewayUnavailable as exc:
        raise _diagnostic_error(exc.reason) from None
    except ValueError:
        raise _diagnostic_error("invalid_response") from None


@router.post(
    "/ai/review-benchmark/evaluate-pasted",
    openapi_extra={"requestBody": {"required": True, "content": {
        "application/json": {"schema": {"type": "object", "required": ["response"],
            "additionalProperties": False, "properties": {
                "response": {"type": "string", "minLength": 1, "maxLength": 512},
            }}}
    }}},
)
async def evaluate_pasted_review(
    request: Request, case_id: str = CASE["case_id"], locale: str = "en", user_id: str = UserId,
) -> dict:
    """Apply only the authored synthetic rubric to an explicitly pasted JSON response."""
    _benchmark_case(case_id)
    if locale not in ("en", "uk"):
        raise HTTPException(status_code=422, detail={"code": "unsupported_locale"})
    try:
        raw = bytearray()
        async for chunk in request.stream():
            if len(raw) + len(chunk) > _MAX_INPUT_BYTES:
                raise ValueError("too large")
            raw.extend(chunk)
        body = json.loads(raw)
        if not isinstance(body, dict) or set(body) != {"response"}:
            raise ValueError("invalid response")
        response = body["response"]
        if not isinstance(response, str) or not response.strip() or len(response) > 512:
            raise ValueError("invalid response")
        result = grade_synthetic_review(response, case_id)
    except (ValueError, RecursionError):
        # Do not include any input, malformed JSON or provider prose in the error.
        raise HTTPException(status_code=422, detail={"code": "invalid_pasted_response"}) from None
    return {**result, "evaluation_kind": "deterministic_pasted_response",
            "provider_called": False, "learning_credit": False, "rubric_locale": "en"}
