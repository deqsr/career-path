"""API adapter to the isolated sandbox; never executes student code in API."""

import asyncio
from dataclasses import dataclass

import httpx

from app.core.config import Settings
from app.services.sandbox_transport import sandbox_client


@dataclass(frozen=True)
class CheckOutcome:
    status: str
    feedback: str
    details: dict | None = None


async def check_practice(code: str, function_name: str, cases: list[dict],
                         runtime_version: str, request_id: str, settings: Settings,
                         *, client: httpx.AsyncClient | None = None) -> CheckOutcome:
    if not 1 <= len(code.encode("utf-8")) <= 12000 or not code.strip():
        raise ValueError("code must contain 1..12000 UTF-8 bytes")
    if not function_name or not cases:
        return CheckOutcome("unavailable", "Перевірка не налаштована для цього завдання.")

    async def perform(http: httpx.AsyncClient) -> CheckOutcome:
        async with asyncio.timeout(8):
            response = await http.post("/check", headers={"X-Sandbox-Token": settings.sandbox_shared_token},
                                       json={"code": code, "function_name": function_name,
                                             "cases": cases, "request_id": request_id,
                                             "runtime_version": runtime_version})
            if response.status_code == 422:
                return CheckOutcome("incorrect", "Код має синтаксичну помилку або порушує правила sandbox.")
            response.raise_for_status()
            data = response.json()
            if (data.get("request_id") != request_id or
                data.get("total_count") != len(cases) or
                not isinstance(data.get("passed_count"), int) or
                not 0 <= data["passed_count"] <= len(cases) or
                data.get("status") not in {"passed", "failed", "code_timeout", "unavailable"}):
                return CheckOutcome("unavailable", "Відповідь перевіряча не підтверджена.")
            if data["status"] == "unavailable":
                return CheckOutcome("unavailable", "Потрібний runtime зараз недоступний.")
            if data["status"] == "code_timeout":
                return CheckOutcome("incorrect", "Ваш код перевищив 3-секундний ліміт виконання.", data)
            if data["status"] == "passed" and data["passed_count"] == len(cases):
                return CheckOutcome("correct", "Усі поведінкові випадки пройдено.", data)
            failing = next((case for case in data.get("cases", []) if not case.get("passed")), None)
            explanation = f" Перевірте випадок: {failing.get('label', 'інший вхід')}." if failing else ""
            return CheckOutcome("incorrect", "Результат не відповідає умові." + explanation, data)

    try:
        if client is not None:
            return await perform(client)
        async with sandbox_client(settings, timeout_seconds=8) as http:
            return await perform(http)
    except (httpx.HTTPError, TimeoutError, ValueError, KeyError):
        return CheckOutcome("unavailable", "Sandbox тимчасово недоступний; спроба збережена.")


async def run_practice(code: str, stdin: str, settings: Settings,
                       *, client: httpx.AsyncClient | None = None) -> dict:
    if not 1 <= len(code.encode("utf-8")) <= 12000 or len(stdin) > 4000:
        raise ValueError("Code or stdin exceeds the limit")

    async def perform(http: httpx.AsyncClient) -> dict:
        async with asyncio.timeout(8):
            response = await http.post("/run", headers={"X-Sandbox-Token": settings.sandbox_shared_token},
                                       json={"code": code, "stdin": stdin})
            if response.status_code == 422:
                return {"execution_status": "syntax_error", "stdout": "", "stderr": "Синтаксична помилка.", "elapsed_ms": 0}
            response.raise_for_status()
            data = response.json()
            raw_status = data.get("status")
            status = {"ok": "executed", "success": "executed", "timeout": "code_timeout",
                      "error": "runtime_error"}.get(raw_status, "runner_unavailable")
            return {"execution_status": status,
                    "stdout": str(data.get("stdout") or "")[:8000],
                    "stderr": str(data.get("stderr") or "")[:8000],
                    "elapsed_ms": data.get("elapsed_ms") or 0}

    try:
        if client is not None:
            return await perform(client)
        async with sandbox_client(settings, timeout_seconds=8) as http:
            return await perform(http)
    except (httpx.HTTPError, TimeoutError, ValueError, KeyError):
        return {"execution_status": "runner_unavailable", "stdout": "", "stderr": "Sandbox тимчасово недоступний.", "elapsed_ms": 0}
