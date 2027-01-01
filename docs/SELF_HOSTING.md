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
