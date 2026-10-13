"""HTTP client for the isolated sandbox's Unix socket or local dev URL."""

import httpx

from app.core.config import Settings


def sandbox_client(settings: Settings, timeout_seconds: float = 8.0) -> httpx.AsyncClient:
    if settings.sandbox_uds_path:
        return httpx.AsyncClient(
            transport=httpx.AsyncHTTPTransport(uds=settings.sandbox_uds_path),
            base_url="http://sandbox", timeout=timeout_seconds, trust_env=False,
        )
    return httpx.AsyncClient(base_url=settings.sandbox_url.rstrip("/"),
                             timeout=timeout_seconds, trust_env=False)
