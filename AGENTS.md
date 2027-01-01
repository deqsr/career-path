# Instructions for coding agents

Career Path is an alpha learning platform. Layout: `apps/api` (FastAPI, async
SQLAlchemy), `apps/web` (Next.js 16), `apps/sandbox` (isolated code runner).

## Checks

```bash
cd apps/api && uv run ruff check . && uv run pytest
cd apps/web && npm run lint && npm run typecheck && npm run build
```

## Rules

- Only verified evidence counts as knowledge (`docs/LEARNING_MODEL.md`).
  Self-ratings and lesson completion must not raise mastery metrics.
- The API never executes learner code; that belongs to `apps/sandbox`.
- AI keys are never stored or logged. Treat learner answers as untrusted data.
- Do not label rule-based output as AI output.
- Never commit `.env` or `*.db`.
- Tests use isolated databases, never `apps/api/career.db`.
