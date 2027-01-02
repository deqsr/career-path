"""Static, read-only production Compose configuration checklist.

Reads resolved Compose JSON on stdin. Never displays its values or starts a service.
A pass is a set of necessary configuration checks, not deployment authorization.
"""

import json
import re
import shlex
import sys
from urllib.parse import unquote, urlsplit

_LOCAL_JWT = "career-path-local-jwt-secret-key-32chars-minimum!"
_LOCAL_TOKEN = "local-development-sandbox-token"
_PLACEHOLDERS = {
    _LOCAL_JWT,
    _LOCAL_TOKEN,
    "change-me-before-production",
    "replace-with-a-long-random-secret-before-production",
    "replace-with-a-long-random-sandbox-token-before-production",
}
_SOCKET_DIR = "/run/sandbox"
_SOCKET = f"{_SOCKET_DIR}/sandbox.sock"


def mapping(value: object) -> dict:
    return value if isinstance(value, dict) else {}


def array(value: object) -> list:
    return value if isinstance(value, list) else []


def explicitly_false(value: object) -> bool:
    return value is False or (isinstance(value, str) and value.lower() in {"0", "false", "off", "no", "n", "f"})


def nondefault_secret(value: object, minimum: int = 32) -> bool:
    return (
        isinstance(value, str)
        and len(value) >= minimum
        and value == value.strip()
        and value not in _PLACEHOLDERS
    )


def https_url(value: object, origin_only: bool) -> bool:
    if not isinstance(value, str) or not value or any(char.isspace() or ord(char) < 32 for char in value) or "*" in value:
        return False
    try:
        url = urlsplit(value)
        # Reject malformed port values as well as credential-bearing URLs.
        _ = url.port
        return (
            url.scheme == "https"
            and bool(url.hostname)
            and url.hostname not in {"localhost", "127.0.0.1", "::1"}
            and not url.username
            and not url.password
            and not url.query
            and not url.fragment
            and (not origin_only or not url.path)
        )
    except ValueError:
        return False


def valid_cors(value: object) -> bool:
    return isinstance(value, str) and all(https_url(origin.strip(), True) for origin in value.split(","))


def command_words(value: object) -> list[str]:
    try:
        if isinstance(value, str):
            return shlex.split(value)
        if isinstance(value, list) and all(isinstance(part, str) for part in value):
            return value
    except ValueError:
        pass
    return []


def explicit_web_start(value: object) -> bool:
    words = command_words(value)
    return words in (["npm", "start"], ["npm", "run", "start"], ["next", "start"])


def explicit_api_no_reload(value: object) -> bool:
    words = command_words(value)
    # Compose may encode the migration/start command as sh -c with one string.
    return bool(words) and any(re.search(r"(?:^|\s)uvicorn(?:$|\s)", word) for word in words) and not any("--reload" in word for word in words)


def socket_volume(service: dict, exactly_one: bool) -> str | None:
    volumes = array(service.get("volumes"))
    if exactly_one and len(volumes) != 1:
        return None
    matches = [
        row.get("source")
        for row in volumes
        if isinstance(row, dict) and row.get("type") == "volume" and row.get("target") == _SOCKET_DIR
    ]
    return matches[0] if len(matches) == 1 and isinstance(matches[0], str) and matches[0] else None


def memory_bytes(value: object) -> int:
    if isinstance(value, bool):
        return 0
    if isinstance(value, int):
        return value
    if isinstance(value, str):
        match = re.fullmatch(r"(\d+)([bkmg]?)", value.lower())
        if match:
            return int(match[1]) * {"": 1, "b": 1, "k": 1024, "m": 1024**2, "g": 1024**3}[match[2]]
    return 0


def positive_at_most(value: object, maximum: float) -> bool:
    try:
        return not isinstance(value, bool) and 0 < float(value) <= maximum
    except (ValueError, TypeError):
        return False


def runner_tmpfs(value: object) -> bool:
    entries = array(value) if isinstance(value, list) else [value]
    # Only the declared runner /tmp mount with the existing protection flags.
    if len(entries) != 1 or not isinstance(entries[0], str):
        return False
    path, _, options = entries[0].partition(":")
    flags = set(options.split(","))
    sizes = [flag[5:] for flag in flags if flag.startswith("size=")]
    return (path == "/tmp" and {"rw", "noexec", "nosuid"} <= flags
            and not {"exec", "suid"} & flags and len(sizes) == 1 and memory_bytes(sizes[0]) == 32 * 1024**2)


def check_config(document: object) -> list[tuple[str, bool]]:
    services = mapping(mapping(document).get("services"))
    web = mapping(services.get("web"))
    api = mapping(services.get("api"))
    db = mapping(services.get("postgres"))
    sandbox = mapping(services.get("sandbox"))
    web_env = mapping(web.get("environment"))
    api_env = mapping(api.get("environment"))
    db_env = mapping(db.get("environment"))
    sandbox_env = mapping(sandbox.get("environment"))

    jwt = api_env.get("JWT_SECRET")
    token = api_env.get("SANDBOX_SHARED_TOKEN")
    socket = socket_volume(sandbox, True)
    database_password = db_env.get("POSTGRES_PASSWORD")
    database_url = api_env.get("DATABASE_URL")
    database_matches = False
    if isinstance(database_url, str) and isinstance(database_password, str):
        try:
            connection = urlsplit(database_url)
            database_matches = (
                connection.scheme == "postgresql+asyncpg"
                and connection.hostname == "postgres"
                and unquote(connection.password or "") == database_password
                and unquote(connection.username or "") == db_env.get("POSTGRES_USER")
            )
        except ValueError:
            pass

    # Do not infer runtime security from the effective manifest. These checks
    # deliberately require explicit static configuration and fail on unknown shapes.
    return [
        ("Expected web/API/Postgres/sandbox services", all(bool(x) for x in (web, api, db, sandbox))),
        ("API production environment", api_env.get("ENVIRONMENT") == "production"),
        ("Demo login explicitly disabled", explicitly_false(api_env.get("ALLOW_DEMO_USER"))),
        ("Private AI endpoints explicitly disabled", explicitly_false(api_env.get("AI_ALLOW_PRIVATE_ENDPOINTS"))),
        ("JWT secret present, length and known-default check", nondefault_secret(jwt)),
        ("Shared sandbox token present, nondefault and matching", nondefault_secret(token) and sandbox_env.get("SANDBOX_SHARED_TOKEN") == token),
        ("HTTPS-only explicit CORS origins", valid_cors(api_env.get("CORS_ORIGINS"))),
        ("HTTPS public API URL configured", https_url(web_env.get("NEXT_PUBLIC_API_URL"), False)),
        ("Explicit web production start command", explicit_web_start(web.get("command"))),
        ("Explicit API start without known reload option", explicit_api_no_reload(api.get("command"))),
        ("Postgres password present, nondefault and API connection matching",
         nondefault_secret(database_password, 16) and database_password != "career" and database_matches),
        ("No published Postgres or runner ports", not db.get("ports") and not sandbox.get("ports")),
        ("Runner network disabled", sandbox.get("network_mode") == "none" and not sandbox.get("networks")),
        ("Runner read-only filesystem", sandbox.get("read_only") is True),
        ("Runner no privilege escalation or devices", not sandbox.get("privileged") and not sandbox.get("devices")
         and not sandbox.get("device_cgroup_rules") and not sandbox.get("cap_add")
         and "ALL" in array(sandbox.get("cap_drop"))
         and any(option in ("no-new-privileges:true", "no-new-privileges=true") for option in array(sandbox.get("security_opt")))
         and sandbox.get("pid") != "host" and sandbox.get("ipc") != "host"),
        ("Runner dedicated Unix socket volume only", bool(socket and socket == socket_volume(api, False)
         and api_env.get("SANDBOX_UDS_PATH") == _SOCKET)),
        ("Runner restricted /tmp", runner_tmpfs(sandbox.get("tmpfs"))),
        ("Runner PID/memory/CPU constraints retained", positive_at_most(sandbox.get("pids_limit"), 64)
         and positive_at_most(memory_bytes(sandbox.get("mem_limit")), 256 * 1024**2)
         and positive_at_most(sandbox.get("cpus"), 0.5)),
    ]


def main() -> int:
    try:
        document = json.load(sys.stdin)
        checks = check_config(document)
    except (ValueError, TypeError, OSError, OverflowError, RecursionError):
        # Parsing and validation errors may include the original secret-bearing input.
        print("FAIL: Effective configuration could not be inspected.")
        return 1
    for name, passed in checks:
        print(f"{'PASS' if passed else 'FAIL'}: {name}")
    print("Static checklist only; live isolation, build, TLS, rate limiting, migrations and backups are unverified.")
    return 0 if all(passed for _, passed in checks) else 1


if __name__ == "__main__":
    raise SystemExit(main())
