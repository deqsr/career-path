#!/usr/bin/env bash
# Local-only Docker preview. No changes without an explicit --start.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
case "${1:-}" in
  ""|--check|--status|--start) ;;
  *) echo "Usage: bash scripts/local_preview.sh [--check|--status|--start]" >&2; exit 2 ;;
esac
if [ "$#" -gt 1 ]; then echo "Expected at most one option." >&2; exit 2; fi

fail() { printf '%s\n' "$1" >&2; exit 1; }
command -v docker >/dev/null || fail "Docker is required; install it separately."
command -v python3 >/dev/null || fail "Python 3 is required for the configuration check."
docker compose version >/dev/null 2>&1 || fail "Docker Compose v2 is required."
[ -f "$ROOT/.env" ] || fail "No .env found. Copy .env.example to .env and review it first."

# Never start this local preview against a remote Docker daemon.
endpoint="${DOCKER_HOST:-}"
if [ -z "$endpoint" ] || [ -n "${DOCKER_CONTEXT:-}" ]; then
  context="${DOCKER_CONTEXT:-$(docker context show 2>/dev/null)}"
  [ -n "$context" ] || fail "Cannot determine the Docker context."
  endpoint="$(docker context inspect "$context" --format '{{.Endpoints.docker.Host}}' 2>/dev/null)" || fail "Cannot determine the Docker endpoint."
fi
case "$endpoint" in
  unix://*|npipe://*) ;;
  *) fail "Local preview requires a local Unix socket or named pipe Docker endpoint." ;;
esac

# !override replaces, rather than appends, the base published ports.
# Compose >=2.24.4 is required; the config check below fails closed otherwise.
overlay() {
  cat <<'YAML'
services:
  web:
    ports: !override
      - "127.0.0.1:3000:3000"
    environment:
      NEXT_PUBLIC_API_URL: http://localhost:8000
  api:
    ports: !override
      - "127.0.0.1:8000:8000"
    environment:
      ALLOW_DEMO_USER: "false"
  postgres:
    ports: !override []
YAML
}
compose() {
  overlay | docker compose --project-directory "$ROOT" --env-file "$ROOT/.env" \
    --project-name career-path-local-preview -f "$ROOT/docker-compose.yml" -f - "$@"
}

# Inspect only the effective configuration; never print it (it may contain keys).
if ! compose config --format json 2>/dev/null | python3 -I -c '
import json, sys
try:
    services = json.load(sys.stdin)["services"]
    api = services["api"]
    web = services["web"]
    db = services["postgres"]
    sandbox = services["sandbox"]
    def valid_ports(service, port):
        ports = service.get("ports", [])
        return (len(ports) == 1 and ports[0].get("host_ip") == "127.0.0.1"
                and str(ports[0].get("published")) == str(port)
                and ports[0].get("target") == port)
    assert valid_ports(web, 3000) and valid_ports(api, 8000)
    assert not db.get("ports") and not sandbox.get("ports")
    assert api["environment"].get("ENVIRONMENT", "development") == "development"
    assert str(api["environment"].get("ALLOW_DEMO_USER")).lower() == "false"
    assert web["environment"]["NEXT_PUBLIC_API_URL"] == "http://localhost:8000"
    assert sandbox.get("network_mode") == "none" and sandbox.get("read_only") is True
    assert "ALL" in sandbox.get("cap_drop", []) and not sandbox.get("privileged", False)
    security_options = sandbox.get("security_opt", [])
    assert isinstance(security_options, list) and all(isinstance(x, str) for x in security_options)
    # Resolved Compose may use ':' or '='. Require one unambiguous enabled value.
    no_new_privileges = [x for x in security_options if x.startswith("no-new-privileges")]
    assert len(no_new_privileges) == 1 and no_new_privileges[0] in (
        "no-new-privileges:true", "no-new-privileges=true",
    )
    assert not sandbox.get("devices")
    volumes = sandbox.get("volumes", [])
    assert len(volumes) == 1 and volumes[0].get("type") == "volume" and volumes[0].get("target") == "/run/sandbox"
except (ValueError, KeyError, TypeError, IndexError, AttributeError, AssertionError):
    sys.exit(1)
'; then
  fail "Local preview configuration rejected. Use recent Compose (2.24.4+) and a development .env; no services were started."
fi
echo "Local preview configuration passed: loopback web/API, no published Postgres, demo login off, Docker sandbox isolation retained."
if [ "${1:-}" = "--status" ]; then
  # The runner is intentionally not published. Use Docker's existing health
  # result (Unix socket connectivity), without executing into its container.
  if ! compose ps --all --format json 2>/dev/null | python3 -I -c '
import http.client, json, sys

try:
    raw = sys.stdin.read().strip()
    try:
        data = json.loads(raw) if raw else []
    except ValueError:
        data = [json.loads(line) for line in raw.splitlines() if line.strip()]
    if isinstance(data, dict):
        data = [data]
    if not isinstance(data, list):
        raise ValueError()
    records = {}
    for row in data:
        if row.get("Project") != "career-path-local-preview":
            continue
        service = row.get("Service")
        if service in ("web", "api", "sandbox", "postgres"):
            if service in records:
                raise ValueError()
            records[service] = row
except (ValueError, TypeError, AttributeError):
    print("Could not read local preview status.")
    sys.exit(1)

def process_ready(service, require_health=False):
    row = records.get(service, {})
    return row.get("State") == "running" and (
        not require_health or row.get("Health") == "healthy"
    )

def local_published(service, port):
    row = records.get(service, {})
    publishers = row.get("Publishers") or []
    return len(publishers) == 1 and any(
        item.get("URL") == "127.0.0.1"
        and item.get("PublishedPort") == port
        and item.get("TargetPort") == port
        and item.get("Protocol") == "tcp"
        for item in publishers
    )

def probe(port, path, expect_api=False):
    # Fixed loopback targets, timeout, no proxy or redirects and no body output.
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=8)
    try:
        conn.request("GET", path, headers={"Accept": "application/json" if expect_api else "text/html"})
        response = conn.getresponse()
        if response.status != 200:
            return False
        if expect_api:
            data = json.loads(response.read(4096))
            return data.get("status") == "ok" and data.get("service") == "career-path-api"
        return "text/html" in response.getheader("Content-Type", "").lower()
    except (OSError, http.client.HTTPException, ValueError, AttributeError):
        return False
    finally:
        conn.close()

checks = {
    "Web register page HTTP": process_ready("web") and local_published("web", 3000) and probe(3000, "/register"),
    "API health HTTP": process_ready("api", True) and local_published("api", 8000) and probe(8000, "/health", True),
    "Postgres health (Docker)": process_ready("postgres", True) and not any(item.get("PublishedPort") for item in (records.get("postgres", {}).get("Publishers") or [])),
    "Runner socket health (Docker)": process_ready("sandbox", True) and not any(item.get("PublishedPort") for item in (records.get("sandbox", {}).get("Publishers") or [])),
}
for name, ready in checks.items():
    print(name + ": " + ("OK" if ready else "NOT READY"))
print("Readiness only: no signup, database query, learner-code execution or AI calls were tested.")
sys.exit(0 if all(checks.values()) else 1)
'; then
    fail "Local preview is not ready. Check the local Compose project and startup logs."
  fi
  exit 0
fi
if [ "${1:-}" != "--start" ]; then
  echo "Preflight only. To build and run: bash scripts/local_preview.sh --start"
  echo "When running, check readiness with: bash scripts/local_preview.sh --status"
  exit 0
fi
docker info >/dev/null 2>&1 || fail "Docker daemon is unavailable. Start your local Docker service and retry."
echo "Starting the local development preview (separate Compose project). Register a local account at http://localhost:3000/register."
echo "Stop with Ctrl+C. No public deployment is configured."
compose up --build
