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

## First learning session (no model key needed)

Open the [local landing page](http://localhost:3000/) after the preview starts.
You can get a useful first result without connecting an external model:

1. Select English or Ukrainian, then **Run scenario** / **Запустити сценарій**
   in the public reservation review. Compare the expected single reservation with the two produced by the
   authored simulation. Neither choice changes mastery or runs visitor code.
2. Choose a review decision and follow the outcome's next-step link. It opens
   `/register?intent=review-demo`. Register a local account with a password
   of at least 12 characters. Do not reuse an external service password.
3. After successful signup, choose **Practise reviewing an AI change (no model
   needed)** / **Практикувати огляд змін AI (модель не потрібна)** to open
   `/change-impact`. Trace one synthetic data path, select
   surfaces to verify, and compare with the stated architecture. This is
   authored practice, not an AI request, actual code scan or knowledge score.
4. Open **Current module** / **Поточний модуль** or **Roadmap** / **Дорожня карта**
   whenever you want to study Python fundamentals. Ordinary signup at `/register` offers the curriculum first.
   Additional public examples at `/review-challenge` need neither an account
   nor a model key.

If the account cannot be created, check local API health and the registration
error before retrying; a green preview status alone does not verify sign-up.
No key is required for these first steps.

## Development-only alternatives

Plain `docker-compose.yml` uses development settings and publishes web/API ports
on host interfaces and PostgreSQL on loopback. It is not suitable for public exposure. The private preview
above uses a separate Compose project; do not confuse its readiness or storage with
a plain Compose session.

Manual API/web development commands in the [README](../README.md#quick-start)
explicitly bind both services to 127.0.0.1. Bare `npm run dev` binds the web
server to all host interfaces for container development; use the documented
loopback command instead when running on your own machine.

Manual API/web development and legacy `start.sh` (macOS/Linux) or `start.bat`
(Windows) do not establish sandbox readiness. Both launch scripts may fetch and pull
Git updates; avoid them when you need a fixed revision. The shell script may launch a
host runner only when its API virtual environment already exists, and the Windows
script does not launch the runner. A startup message is not a readiness check.
Do not use these scripts as an isolation boundary for untrusted code.

## PostgreSQL database

Runtime storage is PostgreSQL with pgvector (Compose uses PostgreSQL 16). The
private preview provisions its own persistent database volume, and the API
service runs `alembic upgrade head` before startup. Keep its project name and
volume stable to retain accounts, notes and progress. Do not remove the volume
unless intentionally discarding that database.

For manual development:

1. Provision a private PostgreSQL database and dedicated application role,
   with the pgvector extension installed for your server version. Keep the
   server on loopback or a private Unix socket; do not expose port 5432 to the
   internet. An authorized database administrator may need to enable `vector`
   in the intended database before the application-role migrations run.
2. Review `apps/api/.env.example` and set `DATABASE_URL` in `apps/api/.env` or the
   environment to the **intended database** using `postgresql+asyncpg://`.
   The example is for development only; use your own credentials and
   percent-encode reserved URL characters in them. Do not commit credentials or
   copy an existing `.env` blindly across database installations.
3. In `apps/api`, run `uv sync --all-extras`, `uv run alembic upgrade head`, then
   `uv run alembic check`. The extension must expose `vector(384)` for knowledge
   chunks. The API starts only with the shipped Alembic revision and no longer
   creates/patches PostgreSQL tables on startup. Fix the database connection or
   migration before launching `uvicorn` rather than falling back to SQLite.
4. Start the loopback API/web as in the README. For a meaningful storage check,
   register a local account, save lesson progress and a note, restart both
   services, then sign back into the same account and verify the saved data.
   `/health` and an Alembic revision alone do not establish persistence.

### Existing SQLite data

An old `apps/api/career.db` may contain private accounts, notes and progress.
Keep the original intact and create a verified backup; changing `DATABASE_URL`
will not transfer its data. Use a separate migration/transfer rehearsal on a
copy into an empty, migrated PostgreSQL database, confirm counts, relationships,
account login and progress, and only then deliberately switch the application to
that database. Avoid starting the new API on a partially imported database. Never
commit database files, dumps or secrets. The legacy migration/export utilities
remain separate from ordinary runtime, and automated tests explicitly use
disposable SQLite with `ENVIRONMENT=test`.

## Planning a production deployment (not supplied)

| Variable | Value |
|---|---|
| `ENVIRONMENT` | `production` |
| `DATABASE_URL` | private PostgreSQL + pgvector using an async driver |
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

This step is optional. The curriculum, authored review examples, AI Workbench,
and Debugging Lab provide practice without a model connection. When you
explicitly want model assistance or a configured-model test, open **Settings**
and enter an allowed OpenAI-compatible endpoint and your own key. Do not put
the key in task prompts, notes, screenshots or committed configuration.
