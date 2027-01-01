# Self-hosting

Career Path is alpha software. The provided `docker-compose.yml` runs
**development servers** (`next dev`, `uvicorn --reload`) and is meant for your own
machine, not for the public internet.

## Run with Docker Compose

```bash
cp .env.example .env
docker compose up --build
```

Web: <http://localhost:3000>, API docs: <http://localhost:8000/docs>.

## Safer local preview

The plain Compose file publishes development ports on all host interfaces by
default. For a private preview with web/API bound to 127.0.0.1, no published
Postgres port, demo login disabled and the existing isolated Docker sandbox,
use the preflight wrapper (Docker Compose 2.24.4+, Python 3):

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
endpoint. Do not use `start.sh` as an isolation boundary for untrusted code;
the isolated Docker sandbox is the local-preview path.

## Settings to change before exposing it

| Variable | Value |
|---|---|
| `ENVIRONMENT` | `production` |
| `JWT_SECRET` | random, at least 32 characters (`openssl rand -hex 32`) |
| `SANDBOX_SHARED_TOKEN` | random (`openssl rand -hex 32`) |
| `ALLOW_DEMO_USER` | `false` |
| `AI_ALLOW_PRIVATE_ENDPOINTS` | `false` |
| `CORS_ORIGINS` | your web origin |

With `ENVIRONMENT=production` the API refuses to start on unsafe defaults.
You also need to change the Postgres password, stop publishing port 5432,
use production builds and put HTTPS with rate limiting in front.

## Backups

```bash
docker compose exec postgres pg_dump -U career career > backup.sql
```

## AI features

Open **Settings** in the app and enter an OpenAI-compatible endpoint and key.
