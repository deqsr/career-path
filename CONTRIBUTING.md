# Як долучитися

Дякуємо за інтерес до Career Path! Підійдуть виправлення багів, покращення
UI, нові уроки та задачі, переклади й правки тексту. Що плануємо далі, описано
в [ROADMAP.md](ROADMAP.md). English-speaking contributors are welcome too:
issues and PRs in English are fine.

Беручи участь, ви погоджуєтеся з [Code of Conduct](CODE_OF_CONDUCT.md).

## Локальний запуск

Рекомендований приватний Docker-preview (Docker Compose 2.24.4+, Bash і Python 3).
З кореня репозиторію:

```bash
[ -f .env ] || cp .env.example .env
bash scripts/local_preview.sh --check
bash scripts/local_preview.sh --start
```

Перегляньте налаштування розробки перед запуском. `--check` нічого не запускає,
а `--start` явно збирає й запускає окремий локальний Compose-проєкт.
Після запуску з іншого термінала можна виконати
`bash scripts/local_preview.sh --status`.
Це середовище розробки, не публічний реліз; не використовуйте звичайний
`docker compose up` чи старі скрипти запуску як перевірку ізоляції або готовності.
Деталі, альтернативи й виробничі вимоги: [Self-hosting](docs/SELF_HOSTING.md).

Не комітьте `.env`, локальну БД чи персональні дані.

## Перед pull request

Окремі базові перевірки з кореня репозиторію (заздалегідь встановіть залежності,
зокрема API dev extra й frontend dev dependencies):

```bash
(cd apps/api && uv run ruff check . && uv run pytest)
(cd apps/web && npm run lint && npm run typecheck && npm run build)
```

Для змін у контенті (`apps/api/app/content/modules/*.yaml`) додатково:

```bash
uv run --project apps/api python scripts/validate_review_content.py
```

Для відтворюваної перевірки кандидата є окремий скрипт
[`release_gate.py`](scripts/release_gate.py), який працює з точним Git-комітом.
Закомітьте зміни (відстежувані файли мають відповідати HEAD). Потрібні Git,
Node.js, npm, довірені вже встановлені залежності Python (з API dev extra)
та frontend `node_modules`. Замість прикладів шляхів підставте свої
абсолютні шляхи.

```bash
python -B scripts/release_gate.py \
  --python /path/to/venv/bin/python --node-modules /path/to/node_modules
```

За замовчуванням це лише план перевірок та перевірка передумов, а не результат
тестування. Для фактичного запуску потрібні Linux із доступними user/network/PID
namespaces і наявний каталог із достатнім місцем для тимчасової копії дерева
та залежностей:

```bash
python -B scripts/release_gate.py --run \
  --workspace-parent /path/to/existing/scratch \
  --python /path/to/venv/bin/python --node-modules /path/to/node_modules
```

Для offline-збірки скрипт явно виконує `npm run build -- --webpack` і фіксує
результат як `frontend offline Webpack build`. Стандартна команда `npm run build`
(Turbopack) вище — окрема перевірка; її результат цей gate не підтверджує.
Так само він не підтверджує роботу в браузері.

Скрипт не встановлює залежності, не використовує робочу БД чи конфігурацію,
не запускає сервіси, браузерні тести, реальні AI-запити або деплой.
Зберігайте точний SHA та фактичні результати перевірок. Невиконана або невдала
обов'язкова перевірка (зокрема якщо збірка потребує мережі) не є успіхом:
виправте причину, а не вимикайте ізоляцію. Окремо потрібні browser/device QA
та виробничі передумови з документації. Успішні локальні перевірки самі по собі
не означають дозволу на публікацію, підтвердження навчальних результатів
чи готовність production.

## Стиль комітів

[Conventional Commits](https://www.conventionalcommits.org/): `feat(web): ...`,
`fix(api): ...`, `docs: ...`, `chore(deps): ...`.

Великі зміни спершу опишіть в issue або специфікації в `specs/`, як це
зроблено для `003-learning-retention-workflow`.
