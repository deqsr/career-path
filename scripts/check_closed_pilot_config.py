"""Read-only native closed-pilot preflight (no Docker, database, or provider calls).

Checks the explicit environment of a dedicated checkout and private state directory.
Never prints configuration values, reads dotenv files, starts or migrates a database,
or establishes that a process actually bound the expected interface.
"""
from __future__ import annotations

import os
import re
import stat
import subprocess
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit

from check_production_config import nondefault_secret

ROOT = Path(__file__).resolve().parents[1]
DISABLED_RUNNER = "disabled-runner.sock"
PROVIDER_VARIABLES = (
    "OPENAI_API_KEY", "ANTHROPIC_API_KEY", "GEMINI_API_KEY", "GOOGLE_API_KEY",
    "OPENROUTER_API_KEY", "AZURE_OPENAI_API_KEY", "DEEPSEEK_API_KEY",
    "GROQ_API_KEY", "HF_TOKEN", "HUGGING_FACE_HUB_TOKEN",
)
PILOT_NAME = re.compile(r"career_(?:dot_)?pilot_[a-z0-9_]{1,40}\Z")


def private_directory(path: Path) -> bool:
    try:
        info = path.lstat()
        return (stat.S_ISDIR(info.st_mode) and info.st_uid == os.getuid()
                and not info.st_mode & 0o077)
    except (OSError, ValueError, RuntimeError):
        return False


def within(path: Path, root: Path) -> bool:
    return path == root or root in path.parents


def port(value: object) -> int | None:
    if not isinstance(value, str) or not value.isascii() or not value.isdigit():
        return None
    try:
        number = int(value)
    except ValueError:
        return None
    return number if 1024 <= number <= 65535 and str(number) == value else None


def private_state(env: dict[str, str], checkout: Path) -> Path | None:
    try:
        path = Path(env.get("PILOT_STATE_DIR", ""))
        if not path.is_absolute() or not private_directory(path):
            return None
        resolved = path.resolve(strict=True)
        if within(resolved, checkout.resolve()) or within(checkout.resolve(), resolved):
            return None
        return resolved
    except (OSError, ValueError, RuntimeError):
        return None


def no_dotenv(checkout: Path) -> bool:
    # Never inspect values: refuse files/symlinks that the app or Next might load.
    try:
        return all(not any(p.name == ".env" or (p.name.startswith(".env.") and p.name != ".env.example")
                           for p in directory.iterdir())
                   for directory in (checkout, checkout / "apps" / "api", checkout / "apps" / "web"))
    except OSError:
        return False


def disabled_runner(env: dict[str, str], state: Path | None) -> bool:
    if state is None or env.get("SANDBOX_URL") != "http://127.0.0.1:1":
        return False
    try:
        supplied = Path(env.get("SANDBOX_UDS_PATH", ""))
        return (supplied.is_absolute() and supplied.name == DISABLED_RUNNER
                and supplied.parent.resolve(strict=True) == state
                and not os.path.lexists(supplied))
    except (OSError, ValueError, RuntimeError):
        return False


def dedicated_postgres(env: dict[str, str], state: Path | None, reserved_ports: set[int | None]) -> bool:
    if (state is None or env.get("PILOT_DATABASE_INTENT") != "fresh-dedicated"
            or any(env.get(key) for key in ("PGHOST", "PGHOSTADDR", "PGPORT", "PGUSER", "PGDATABASE",
                                            "PGPASSWORD", "PGSERVICE", "PGSERVICEFILE", "PGOPTIONS", "PGPASSFILE"))):
        return False
    try:
        raw = env.get("DATABASE_URL", "")
        if any(c.isspace() or ord(c) < 32 for c in raw):
            return False
        url = urlsplit(raw)
        name = unquote(url.path.removeprefix("/"))
        user = unquote(url.username or "")
        if (url.scheme not in {"postgresql+asyncpg", "postgresql+psycopg"} or url.fragment
                or not PILOT_NAME.fullmatch(name) or not re.fullmatch(r"[a-zA-Z_][a-zA-Z0-9_-]{0,62}", user)
                or user in {"postgres", "career"}):
            return False
        if url.hostname == "127.0.0.1":
            return (url.port is not None and url.port >= 1024 and url.port != 5432
                    and url.port not in reserved_ports and not url.query
                    and bool(PILOT_NAME.fullmatch(user))
                    and nondefault_secret(unquote(url.password or ""), 16))
        if url.hostname is not None or url.port is not None or url.password is not None:
            return False
        # Dedicated local PostgreSQL socket: peer authentication may not use a password.
        query = parse_qs(url.query, strict_parsing=True, keep_blank_values=True)
        if set(query) != {"host", "port"} or any(len(values) != 1 for values in query.values()):
            return False
        db_port = port(query["port"][0])
        socket_dir = Path(query["host"][0])
        resolved = socket_dir.resolve(strict=True)
        return (db_port is not None and db_port != 5432 and db_port not in reserved_ports
                and socket_dir.is_absolute() and private_directory(socket_dir)
                and resolved != state and within(resolved, state))
    except (OSError, TypeError, ValueError, RuntimeError):
        return False


def checks(env: dict[str, str], checkout: Path, head: str | None, clean: bool) -> list[tuple[str, bool]]:
    state = private_state(env, checkout)
    api_port, web_port = port(env.get("PILOT_API_PORT")), port(env.get("PILOT_WEB_PORT"))
    ports_ok = api_port is not None and web_port is not None and api_port != web_port
    return [
        ("Exact named Git revision; tracked checkout clean", bool(clean and head and re.fullmatch(r"[0-9a-f]{40}", head)
                                                                   and env.get("PILOT_BUILD_SHA") == head)),
        ("Private owner-only state directory outside checkout", state is not None),
        ("No implicit dotenv files (presence only)", no_dotenv(checkout)),
        ("Explicit loopback web and API addresses; distinct ports", bool(ports_ok
            and env.get("PILOT_API_HOST") == env.get("PILOT_WEB_HOST") == "127.0.0.1"
            and env.get("NEXT_PUBLIC_API_URL") == f"http://127.0.0.1:{api_port}"
            and env.get("CORS_ORIGINS") == f"http://127.0.0.1:{web_port}")),
        ("Fresh-dedicated PostgreSQL target intent; nondefault local target", dedicated_postgres(env, state, {api_port, web_port})),
        ("Production startup guards; demo and private AI endpoints disabled", env.get("ENVIRONMENT") == "production"
            and env.get("ALLOW_DEMO_USER") == "false" and not env.get("DEV_SESSION_EMAIL")
            and env.get("AI_ALLOW_PRIVATE_ENDPOINTS") == "false"),
        ("Distinct nondefault JWT and sandbox secrets", nondefault_secret(env.get("JWT_SECRET"))
            and nondefault_secret(env.get("SANDBOX_SHARED_TOKEN")) and env.get("JWT_SECRET") != env.get("SANDBOX_SHARED_TOKEN")),
        ("Deterministic retention only; AI and code grading disabled", env.get("RETENTION_ENABLED") == "true"
            and env.get("RETENTION_AI_GRADING_ENABLED") == env.get("RETENTION_CODE_ENABLED") == "false"),
        ("No runner configured: dedicated absent Unix socket; local fallback", disabled_runner(env, state)),
        ("No common provider keys in this environment; offline embedding and telemetry flags", not any(env.get(key) for key in PROVIDER_VARIABLES)
            and env.get("HF_HUB_OFFLINE") == env.get("TRANSFORMERS_OFFLINE") == env.get("NEXT_TELEMETRY_DISABLED") == "1"),
    ]


def main() -> int:
    try:
        head = subprocess.run(["git", "rev-parse", "HEAD"], cwd=ROOT, text=True,
                              stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True).stdout.strip()
        clean = not subprocess.run(["git", "status", "--porcelain", "--untracked-files=no"], cwd=ROOT,
                                   stdout=subprocess.PIPE, stderr=subprocess.DEVNULL, check=True).stdout
        result = checks(dict(os.environ), ROOT, head, clean)
    except (OSError, TypeError, ValueError, RuntimeError, subprocess.SubprocessError):
        print("FAIL: Closed-pilot configuration could not be inspected.")
        return 1
    for name, passed in result:
        print(f"{'PASS' if passed else 'FAIL'}: {name}")
    print("Static only: operator intent, actual listener/network isolation, database freshness/revision, browser keys, Day 0 and participant approval remain unverified.")
    return 0 if all(passed for _, passed in result) else 1


if __name__ == "__main__":
    raise SystemExit(main())
