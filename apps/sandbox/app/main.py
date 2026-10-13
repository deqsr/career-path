import ast
import hmac
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from fastapi import FastAPI, Header, HTTPException, status
from pydantic import BaseModel, Field, model_validator

from app.checker import check_code

if os.name != "nt":
    import resource

app = FastAPI(title="Career Path Sandbox", docs_url=None, redoc_url=None)
MAX_CODE_BYTES = int(os.getenv("SANDBOX_MAX_CODE_BYTES", "12000"))
TIMEOUT_SECONDS = int(os.getenv("SANDBOX_TIMEOUT_SECONDS", "3"))
BLOCKED_IMPORTS = {"ctypes", "multiprocessing", "socket", "subprocess"}
SANDBOX_SHARED_TOKEN = os.getenv("SANDBOX_SHARED_TOKEN", "local-development-sandbox-token")


class RunCodeInput(BaseModel):
    code: str = Field(min_length=1, max_length=MAX_CODE_BYTES)
    stdin: str = Field(default="", max_length=4_000)


class CheckCase(BaseModel):
    label: str = Field(min_length=1, max_length=100)
    args: list = Field(max_length=20)
    expected: object


class CheckCodeInput(BaseModel):
    code: str
    function_name: str = Field(min_length=1, max_length=100)
    cases: list[CheckCase] = Field(min_length=1, max_length=20)
    request_id: str = Field(min_length=1, max_length=64)
    runtime_version: str = Field(default="3.12", max_length=16)

    @model_validator(mode="after")
    def check_byte_size(self) -> "CheckCodeInput":
        if not 1 <= len(self.code.encode("utf-8")) <= MAX_CODE_BYTES or not self.code.strip():
            raise ValueError("code must be 1..12000 UTF-8 bytes")
        return self


def validate_code(code: str) -> None:
    try:
        tree = ast.parse(code)
    except SyntaxError as error:
        raise HTTPException(status_code=422, detail=f"Синтаксична помилка: {error.msg}") from error
    for node in ast.walk(tree):
        if isinstance(node, (ast.Import, ast.ImportFrom)):
            modules = [alias.name.split(".")[0] for alias in node.names]
            if any(module in BLOCKED_IMPORTS for module in modules):
                raise HTTPException(status_code=422, detail="Цей модуль недоступний у навчальному sandbox.")


def limit_resources() -> None:
    if os.name == "nt":
        return
    resource.setrlimit(resource.RLIMIT_CPU, (TIMEOUT_SECONDS, TIMEOUT_SECONDS + 1))
    resource.setrlimit(resource.RLIMIT_AS, (128 * 1024 * 1024, 128 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_FSIZE, (1 * 1024 * 1024, 1 * 1024 * 1024))
    resource.setrlimit(resource.RLIMIT_NPROC, (32, 32))


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}


@app.post("/run")
async def run_code(
    payload: RunCodeInput,
    x_sandbox_token: str | None = Header(default=None),
) -> dict:
    if not x_sandbox_token or not hmac.compare_digest(x_sandbox_token, SANDBOX_SHARED_TOKEN):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    validate_code(payload.code)
    with tempfile.TemporaryDirectory(dir="/tmp") as directory:
        script_path = Path(directory) / "main.py"
        script_path.write_text(payload.code, encoding="utf-8")
        try:
            result = subprocess.run(
                [sys.executable, "-I", "-B", str(script_path)],
                cwd=directory,
                input=payload.stdin,
                text=True,
                capture_output=True,
                timeout=TIMEOUT_SECONDS,
                env={"PYTHONIOENCODING": "utf-8", "PATH": "/usr/local/bin:/usr/bin:/bin"},
                preexec_fn=limit_resources if os.name != "nt" else None,
            )
        except subprocess.TimeoutExpired:
            return {"status": "timeout", "stdout": "", "stderr": "Перевищено ліміт часу виконання."}
    return {
        "status": "ok" if result.returncode == 0 else "error",
        "stdout": result.stdout[:8_000],
        "stderr": result.stderr[:8_000],
        "exit_code": result.returncode,
    }


@app.post("/check")
async def check_submission(
    payload: CheckCodeInput,
    x_sandbox_token: str | None = Header(default=None),
) -> dict:
    if not x_sandbox_token or not hmac.compare_digest(x_sandbox_token, SANDBOX_SHARED_TOKEN):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Unauthorized")
    validate_code(payload.code)
    return check_code(payload.code, payload.function_name,
                      [case.model_dump() for case in payload.cases],
                      payload.request_id, payload.runtime_version)
