# Як долучитися

Дякуємо за інтерес до Career Path! Підійдуть виправлення багів, покращення
UI, нові уроки та задачі, переклади й правки тексту. Що плануємо далі, описано
в [ROADMAP.md](ROADMAP.md). English-speaking contributors are welcome too:
issues and PRs in English are fine.

Беручи участь, ви погоджуєтеся з [Code of Conduct](CODE_OF_CONDUCT.md).

## Локальний запуск

```bash
./start.sh            # macOS / Linux: sandbox + API + web
# або
docker compose up     # усе в контейнерах
```

API створює `apps/api/career.db` і наповнює його курсом під час першого
запуску. Не комітьте цей файл: у ньому ваші облікові дані й нотатки.

## Перед pull request

```bash
cd apps/api && uv run ruff check . && uv run pytest
cd apps/web && npm run lint && npm run typecheck && npm run build
```

Для змін у контенті (`apps/api/app/content/modules/*.yaml`) додатково:

```bash
uv run --project apps/api python scripts/validate_review_content.py
```

## Стиль комітів

[Conventional Commits](https://www.conventionalcommits.org/): `feat(web): ...`,
`fix(api): ...`, `docs: ...`, `chore(deps): ...`.

Великі зміни спершу опишіть в issue або специфікації в `specs/`, як це
зроблено для `003-learning-retention-workflow`.
