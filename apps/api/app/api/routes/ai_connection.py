"""Explicit, non-mutating connectivity check with no learner data."""

import json

from fastapi import APIRouter, HTTPException, Request
from pydantic import ValidationError

from app.api.deps import UserId
from app.api.schemas.retention import AIConnection
from app.core.config import get_settings
from app.services.ai_gateway import GatewayUnavailable, request_completion

router = APIRouter(tags=["ai"])
_MAX_INPUT_BYTES = 4096


@router.post(
    "/ai/connection/preflight",
    openapi_extra={"requestBody": {"required": True, "content": {
        "application/json": {"schema": AIConnection.model_json_schema()}
    }}},
)
async def connection_preflight(request: Request, user_id: str = UserId) -> dict:
    """Check only the selected primary model with a tiny, fixed JSON response."""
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
        raise HTTPException(status_code=422, detail="Неприпустимі налаштування підключення") from None

    # The existing bounded gateway preserves private-host policy and redirect
    # refusal; removing fallback models prevents a false primary-model pass.
    selected = connection.model_copy(update={"fallback_models": []})
    messages = [{"role": "user", "content": 'Return exactly {"ok":true} as JSON. Nothing else.'}]
    try:
        response = await request_completion(
            selected, messages, get_settings(), max_output_tokens=24,
        )
        if len(response) > 128:
            raise ValueError("invalid preflight response")
        parsed = json.loads(response)
        if not isinstance(parsed, dict) or set(parsed) != {"ok"} or parsed["ok"] is not True:
            raise ValueError("invalid preflight response")
    except (GatewayUnavailable, ValueError):
        raise HTTPException(status_code=503, detail="Підключення до обраної моделі не підтверджено") from None
    return {"status": "ok", "capability": "json_completion", "model_selection": "primary"}
