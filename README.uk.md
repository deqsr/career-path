# Career Path — Python Backend 🚀

> 🇬🇧 [English version](README.md) · 🗺 [Roadmap](ROADMAP.md) · ⚠️ **Статус: alpha, не релізна версія**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Python 3.12](https://img.shields.io/badge/python-3.12-3776AB?logo=python&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)

**Career Path** — україномовна освітня платформа для вивчення Python Backend і практики знань. Вона допомагає готуватися до роботи Junior Python Backend Developer, але не гарантує оффер.

Програма спирається на [Python Backend Roadmap](https://telegra.ph/Python-Backend-Roadmap-11-29). Новий сценарій повторення перевіряє відповіді й застосування знань; опис поточного стану та обмежень є в [навчальній моделі](docs/LEARNING_MODEL.md).

---

## Спробуйте рев’ю до реєстрації

На публічній головній сторінці є короткий навчальний приклад рев’ю коду.
На знімку повторний запит створив два резерви замість одного й показано пояснення
після вибору вимоги виправити помилку. Це авторська демонстрація в браузері,
а не висновок AI, виконання коду учня чи оцінка засвоєння.

![Публічна демонстрація рев’ю Career Path: очікувався один резерв, отримано два, обрано вимогу виправлення](docs/screenshots/public-review-demo-uk.webp)

## 🌟 Ключові можливості платформи

### 1. 9 модулів структурованої програми (Curriculum)
Повний шлях від фундаментальних основ до продакшн-деплою та проходження співбесід:
1. **Python Core** — типи даних, пам'ять, ООП/SOLID, декоратори, генератори, винятки.
2. **Інженерні звички** — Git, Git Flow, Clean Code, модульне тестування (Pytest, Mock, Fixtures).
3. **Problem Solving & Структури** — структури даних, алгоритми пошуку/сортування, обчислювальна складність Big-O.
4. **Web & FastAPI** — REST API, асинхронність (AsyncIO), Pydantic v2, Dependency Injection, Middleware.
5. **PostgreSQL & Бази даних** — нормалізація, індекси (B-Tree, GIN), транзакції, SQLAlchemy 2.0 Async, Alembic.
6. **Async Architecture** — конкурентність, фонові завдання та надійна обробка подій.
7. **Delivery & Безпека** — Docker, CI/CD, JWT-автентифікація, OWASP Top 10, CORS, rate limiting.
8. **AI у бекенді** — інтеграція LLM API, Function Calling, семантичний пошук та векторні бази (pgvector).
9. **Портфоліо та оффер** — підготовка резюме (DOU/Djinni), технічні мок-інтерв'ю, алгоритмічні запитання.

### 2. Інтерактивний навчальний процес
- **Покроковий переглядач уроків (Lesson Viewer)** — теорія розбита на невеликі кроки з виділенням коду та можливістю копіювання прикладів в один клік.
- **Робоча зона завдань (Task Workspace)**:
  - Редактор коду **CodeMirror 6** із підтримкою підсвічування синтаксису Python 3.12.
  - Запуск коду на сервері з виведенням stdout, stderr та коду повернення.
  - Чекліст критеріїв прийомки (Definition of Done).
  - Система прогресивних підказок (Hint 1 → Hint 2 → Hint 3) без передчасних спойлерів.
  - Стара самооцінка складності зберігається в історії завдань, але не є підтвердженням знань у новому повторенні.
- **Повторення та закріплення (сценарій 003)**:
  - Короткі щоденні сесії 10/15 хвилин з авторськими питаннями лише за вивченими темами.
  - Спершу відповідь, потім еталон і конкретний розбір за критеріями; підказка та самоперевірка позначаються окремо.
  - Добровільна практика на іншому прикладі не пересуває термін щоденного повторення.
  - Навчальні квізи мають фіксований набір призначених питань; пропуски входять у знаменник.
  - Питання за нотатками пропонуються AI після натискання кнопки та публікуються лише після перевірки учнем.
- **Банк запитань для співбесід (Interview Prep)**:
  - Збірка реальних технічних питань за категоріями (Python, SQL, Web, Async, System Design).
  - Приховані еталонні відповіді з поясненням критеріїв оцінювання рекрутерами.
  - Трекінг прогресу підготовки та запуск мок-інтерв'ю з AI.
- **Особисті нотатки (Notes)** — Markdown-нотатки з миттєвим пошуком та фільтрацією.
- **Дашборд навчання**:
  - Окремі лічильники самостійних перевірених відповідей, допомоги, самоперевірки, нового прикладу й відкладеного відтворення.
  - Тижнева активність та наступний доступний крок. Завершення уроку не зараховується як перевірене знання.

### 3. Персональний ШІ-Наставник (AI Mentor)
- Повна інтеграція з локальним шлюзом **OmniRoute** (`http://localhost:20128/v1`).
- За замовчуванням підтримує флагманську модель `auto/claude-opus` із резервними моделями `deepseek-chat` та `auto/claude-sonnet`.
- Локальний семантичний RAG-пошук по базі знань курсу (`intfloat/multilingual-e5-small` + `pgvector`).
- Швидкі сценарії: розбір коду, моделювання технічного інтерв'ю, пояснення архітектурних рішень.

📖 [Навчання з Codex і ChatGPT](docs/guides/ai-coding-assistants.md) · [Практикум: від виправлення бага до портфоліо та співбесіди](docs/guides/ai-assisted-job-ready-workflow.md).

---

## Стан сценарію 003

Новий workflow повторення локально увімкнений для власника. Для нових інсталяцій
`RETENTION_ENABLED=false` лишається типовим. Опубліковано банк Python Core 1–9;
інші уроки та модулі чекають редакторської перевірки й пілота. Старі картки,
самооцінки та відсоток завершення зберігаються як legacy-історія і не входять у
показник самостійно перевірених відповідей. Повернення прапора до `false`
відновлює старий інтерфейс без видалення нової історії.

Порядок міграції й відкату описаний у [процедурі розгортання](docs/retention-migrations.md),
фактичні перевірки та непроходжені gates — у [звіті валідації](docs/retention-validation.md).

---

## 🛠 Технологічний стек

- **Frontend**: Next.js 16 (App Router, Turbopack), React 19, Tailwind CSS 4, Zustand, CodeMirror 6, Lucide Icons.
- **Backend**: FastAPI, Python 3.12/3.14, SQLAlchemy 2.0 (Asyncio), Alembic, Pydantic v2, PyYAML.
- **База даних**: PostgreSQL 16 + pgvector.
- **AI / LLM**: LiteLLM / OmniRoute API, FastEmbed / Sentence-Transformers (E5-small).
- **Тестування та якість коду**: Pytest, Pytest-Asyncio, Ruff, TypeScript 5.8.

---

## ⚡ Швидкий старт

### Варіант 1: Запуск у Docker Compose (Рекомендовано)

1. Скопіюйте файл змінних оточення:
   ```bash
   cp .env.example .env
   ```
2. Запустіть усі сервіси:
   ```bash
   docker compose up --build
   ```
3. Відкрийте застосунок:
   - Вебінтерфейс: [http://localhost:3000](http://localhost:3000)
   - Swagger API документація: [http://localhost:8000/docs](http://localhost:8000/docs)

### Варіант 2: Локальний запуск для розробки

#### 1. Backend (FastAPI)
```bash
cd apps/api
# Встановлення залежностей через uv (або pip)
uv sync --all-extras
# Запуск міграцій та сервера
uv run alembic upgrade head
uv run uvicorn app.main:app --reload --port 8000
```

#### 2. Frontend (Next.js)
```bash
cd apps/web
npm install
npm run dev
```

#### Локальна база даних

`apps/api/career.db` створюється автоматично під час першого запуску API й
заповнюється навчальним каталогом. Файл не зберігається в Git: у ньому ваш
обліковий запис, нотатки та прогрес. Щоб продовжити на іншому пристрої,
скопіюйте `apps/api/career.db` вручну, створіть `apps/api/.env` з
`apps/api/.env.example` і виконайте `uv run alembic upgrade head` з каталогу
`apps/api`. Налаштування AI (адреса шлюзу та ключ) вводяться в інтерфейсі й
зберігаються лише в браузері.

---

## 🧪 Тестування та перевірка коду

### Тести бекенду (Pytest & Ruff)
```bash
cd apps/api
uv run pytest
uv run ruff check .
```

### Перевірка фронтенду (TypeScript & ESLint & Build)
```bash
cd apps/web
npm run typecheck
npm run lint
npm run build
```

---

## 📐 Архітектура системи

```
career-path/
├── apps/
│   ├── api/                  # FastAPI бекенд
│   │   ├── app/
│   │   │   ├── api/routes/   # Роутери (roadmap, lessons, tasks, review, analytics, interview, mentor, notes)
│   │   │   ├── api/schemas/  # Модульні Pydantic схеми
│   │   │   ├── content/      # 9 YAML-модулів навчальної програми та банк повторення
│   │   │   ├── db/           # SQLAlchemy 2.0 моделі та Alembic-міграції
│   │   │   └── services/     # сесії повторення, перевірка, аналітика та RAG
│   │   └── tests/            # Набір автотестів Pytest
│   ├── web/                  # Next.js 16 клієнт
│   │   ├── app/              # App Router (dashboard, roadmap, modules, lessons, tasks, reviews, interviews, mentor, notes, settings)
│   │   ├── components/       # UI-компоненти, layout, CodeEditor
│   │   └── lib/              # API-клієнт, Zustand стори, TypeScript типи
│   └── sandbox/              # Безпечний ізольований runner коду
└── docker-compose.yml        # Мультиконтейнерна конфігурація
```

---

## Внесок і ліцензія

Проєкт на ранній стадії, і попереду багато роботи: мультимовність, повна
AI-персоналізація навчання, нові треки. План описаний у [ROADMAP.md](ROADMAP.md).
Pull request-и вітаються, див. [CONTRIBUTING.md](CONTRIBUTING.md) та
[SECURITY.md](SECURITY.md). Код поширюється за ліцензією [MIT](LICENSE).
