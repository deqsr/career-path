"""Read-only liveness observation for the configured evidence code runner."""

import asyncio
import json

import httpx

from app.core.config import Settings
from app.services.sandbox_transport import sandbox_client


async def code_check_status(settings: Settings) -> dict:
    """Never run code, reveal runner addresses, or mistake health for a check."""
    if not settings.retention_enabled:
        status = "retention_disabled"
    elif not settings.retention_code_enabled:
        status = "code_checks_disabled"
    else:
        status = "not_confirmed"
        try:
            async with asyncio.timeout(2), sandbox_client(settings, timeout_seconds=2) as http:
                # Existing unauthenticated liveness contract on the configured
                # internal transport. No user input, shared token, code, or cases.
                async with http.stream("GET", "/health", follow_redirects=False) as response:
                    if response.status_code == 200:
                        data = bytearray()
                        async for chunk in response.aiter_bytes(chunk_size=512):
                            if len(data) + len(chunk) > 1024:
                                raise ValueError("invalid health response")
                            data.extend(chunk)
                        parsed = json.loads(data)
                        if isinstance(parsed, dict) and parsed.get("status") == "ok":
                            status = "reachable_unverified"
        except (TimeoutError, httpx.HTTPError, ValueError):
            # A technical failure is not a failed learner check.
            status = "not_confirmed"
    return {
        "status": status,
        "retention_enabled": settings.retention_enabled,
        "code_checks_enabled": settings.retention_code_enabled,
        "checker_verified": False,
        "limitations": "Liveness only; authentication, runtime and code checking are not verified.",
    }
