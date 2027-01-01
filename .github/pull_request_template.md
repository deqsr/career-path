## Що змінено

## Як перевірено

- [ ] `cd apps/api && uv run ruff check . && uv run pytest`
- [ ] `cd apps/web && npm run lint && npm run typecheck && npm run build`
- [ ] Для змін контенту: `uv run --project apps/api python scripts/validate_review_content.py`
