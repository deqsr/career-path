"""Bounded OpenAI-compatible transport for grading and note drafts.

The key stays only in request headers.  Failures never return upstream bodies or
exception strings, and redirects are never followed.
"""

import asyncio
import ipaddress
import json
import socket
from urllib.parse import urlsplit

import httpx

from app.api.schemas.retention import AIConnection
from app.core.config import Settings


class GatewayUnavailable(Exception):
    def __init__(self, reason: str = "unconfirmed") -> None:
        super().__init__("AI grading is unavailable")
        self.reason = reason


class _InvalidCompletion(ValueError):
    pass


def _decode_completion(payload: bytes | bytearray) -> str:
    try:
        content = json.loads(payload)["choices"][0]["message"]["content"]
        if isinstance(content, str) and content.strip():
            return content.strip()
    except (KeyError, IndexError, TypeError, ValueError) as exc:
        raise _InvalidCompletion() from exc
    raise _InvalidCompletion()


def _provider_reason(status: int) -> str:
    if status in (401, 403):
        return "authorization_rejected"
    if status == 429:
        return "rate_limited"
    if status == 404:
        return "model_or_endpoint_not_found"
    if 500 <= status <= 599:
        return "provider_unavailable"
    return "unconfirmed"


async def _validated_base_url(connection: AIConnection, settings: Settings,
                              skip_dns: bool = False) -> str:
    parsed = urlsplit(str(connection.api_base_url))
    if (
        parsed.scheme not in ("http", "https") or not parsed.hostname
        or parsed.username is not None or parsed.password is not None
        or connection.api_base_url.query is not None or connection.api_base_url.fragment is not None
    ):
        # Base endpoints must not carry credential-like URL components.
        # Match the explicit model tests and mentor policy; never echo the URL.
        raise GatewayUnavailable()
    if not settings.ai_allow_private_endpoints:
        host = parsed.hostname.lower()
        if host in ("localhost", "host.docker.internal") or host.endswith(".local"):
            raise GatewayUnavailable()
        try:
            addresses = [ipaddress.ip_address(host)]
        except ValueError as exc:
            if skip_dns:
                raise GatewayUnavailable() from exc
            try:
                resolved = await asyncio.to_thread(socket.getaddrinfo, host, parsed.port or 443)
                addresses = [ipaddress.ip_address(info[4][0]) for info in resolved]
            except (OSError, ValueError) as exc:
                raise GatewayUnavailable() from exc
        if not addresses or any(not address.is_global for address in addresses):
            raise GatewayUnavailable()
    return str(connection.api_base_url).rstrip("/")


async def request_completion(connection: AIConnection, messages: list[dict[str, str]],
                             settings: Settings, *, transport: httpx.AsyncBaseTransport | None = None,
                             max_output_tokens: int | None = None, diagnostic: bool = False) -> str:
    """Return only a nonempty content string within 15s and two requests."""
    models = [connection.model, *(connection.fallback_models[:1])]
    if len(models) == 1:
        models.append(models[0])
    reasons: list[str] = []
    try:
        async with asyncio.timeout(15):
            base = await _validated_base_url(connection, settings, skip_dns=transport is not None)
            async with httpx.AsyncClient(
                timeout=httpx.Timeout(7.0, connect=3.0), follow_redirects=False,
                trust_env=False, transport=transport,
            ) as client:
                for model in models[:2]:
                    try:
                        payload = {"model": model, "messages": messages,
                                   "temperature": 0, "stream": False,
                                   "response_format": {"type": "json_object"}}
                        if max_output_tokens is not None:
                            payload["max_tokens"] = max_output_tokens
                        async with client.stream(
                            "POST", f"{base}/chat/completions",
                            headers={"Authorization": f"Bearer {connection.api_key}"},
                            json=payload,
                        ) as response:
                            if response.is_redirect:
                                raise GatewayUnavailable()
                            response.raise_for_status()
                            if max_output_tokens is not None:
                                # Bound even noncompliant providers; a JSON envelope
                                # for a 24-token capability probe needs little space.
                                chunks = bytearray()
                                async for chunk in response.aiter_bytes(chunk_size=4096):
                                    if len(chunks) + len(chunk) > 8192:
                                        raise _InvalidCompletion()
                                    chunks.extend(chunk)
                                return _decode_completion(chunks)
                            return _decode_completion(await response.aread())
                    except httpx.HTTPStatusError as exc:
                        reasons.append(_provider_reason(exc.response.status_code))
                    except httpx.TimeoutException:
                        reasons.append("timeout")
                    except httpx.HTTPError:
                        reasons.append("unconfirmed")
                    except _InvalidCompletion:
                        reasons.append("invalid_response")
                    except (KeyError, IndexError, TypeError, ValueError):
                        reasons.append("unconfirmed")
    except TimeoutError as exc:
        raise GatewayUnavailable("timeout" if diagnostic else "unconfirmed") from exc
    # Retry outcomes can conflict. Do not invent one cause for mixed failures.
    reason = reasons[0] if reasons and len(set(reasons)) == 1 else "unconfirmed"
    raise GatewayUnavailable(reason if diagnostic else "unconfirmed")
