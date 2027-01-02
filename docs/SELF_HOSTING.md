# Self-hosting

Career Path is alpha software. The provided `docker-compose.yml` runs
**development servers** (`next dev`, `uvicorn --reload`) and is meant for your own
machine, not for the public internet.

## Recommended: private local Docker preview

The plain Compose file publishes development ports on all host interfaces by
default. For a private preview with web/API bound to 127.0.0.1, no published
Postgres port, demo login disabled and the existing isolated Docker sandbox,
use the preflight wrapper (Docker Compose 2.24.4+, Bash, Python 3):

```bash
[ -f .env ] || cp .env.example .env
bash scripts/local_preview.sh --check
bash scripts/local_preview.sh --start
```

The check is read-only: it does not install, pull, build, start or print the
resolved environment. Start explicitly builds and runs a separate local
Compose project; register a normal local account at
<http://localhost:3000/register>. Ctrl+C stops the foreground session.
In a second terminal, after starting the preview, run:

```bash
bash scripts/local_preview.sh --status
```

It reads only this local Compose project's service status, checks the fixed
loopback registration page and API health endpoint, and uses Docker’s existing
Postgres and sandbox socket health results. It never creates an account,
executes learner code or calls an AI model. A passing result means basic
readiness, not successful signup, persistence or code verification.
The runner remains unpublished; its Docker health only confirms socket
connectivity. This is still development-only, not a production security guarantee.
The wrapper refuses a non-development environment or a non-local Docker
endpoint. Web: <http://localhost:3000>, API docs: <http://localhost:8000/docs>.

## Development-only alternatives

Plain `docker-compose.yml` uses development settings and publishes web/API/database
ports on host interfaces. It is not suitable for public exposure. The private preview
above uses a separate Compose project; do not confuse its readiness or storage with
a plain Compose session.

Manual API/web development and legacy `start.sh` (macOS/Linux) or `start.bat`
(Windows) do not establish sandbox readiness. Both launch scripts may fetch and pull
Git updates; avoid them when you need a fixed revision. The shell script may launch a
host runner only when its API virtual environment already exists, and the Windows
script does not launch the runner. A startup message is not a readiness check.
Do not use these scripts as an isolation boundary for untrusted code.

## Planning a production deployment (not supplied)

| Variable | Value |
|---|---|
| `ENVIRONMENT` | `production` |
| `JWT_SECRET` | random, at least 32 characters (`openssl rand -hex 32`) |
| `SANDBOX_SHARED_TOKEN` | random (`openssl rand -hex 32`) |
| `ALLOW_DEMO_USER` | `false` |
| `AI_ALLOW_PRIVATE_ENDPOINTS` | `false` |
| `CORS_ORIGINS` | your web origin |

The API has production startup guards, but those settings alone do not establish
production readiness. This repository does not supply a production Compose configuration.
Prepare the intended configuration separately and use the existing
[read-only production configuration preflight](production-preflight.md) to check it.
A passing checklist is necessary, not sufficient: production builds, HTTPS,
rate limiting, database credentials and unpublished database/runner ports,
actual sandbox isolation, migrations, and verified backup/restore still require review.
Do not expose the development Compose file or preview; obtain release approval first.

## Backups

For a running private preview, target its explicit Compose project:

```bash
docker compose -p career-path-local-preview exec -T postgres pg_dump -U career career > backup.sql
```

A plain Compose installation uses a different project name. Confirm the intended
local project before exporting. The backup may contain private account data; store it
securely and verify restore separately.

## AI features

Open **Settings** in the app and enter an OpenAI-compatible endpoint and key.
