# Career Path — Python Backend 🚀

**Career Path** — повноцінна україномовна освітня платформа та екосистема для підготовки розробників від нуля до першого Job Offer на позицію **Junior Python Backend Developer**.

Проєкт побудовано на основі перевіреного [Python Backend Roadmap](https://telegra.ph/Python-Backend-Roadmap-11-29), когнітивних методик навчання (Active Recall, SM-2 Spaced Repetition, Cognitive Load Theory) та сучасного технологічного стеку 2026 року.

---

## 🌟 Ключові можливості платформи

### 1. 8 модулів структурованої програми (Curriculum)
Повний шлях від фундаментальних основ до продакшн-деплою та проходження співбесід:
1. **Python Core** — типи даних, пам'ять, ООП/SOLID, декоратори, генератори, винятки.
2. **Інженерні звички** — Git, Git Flow, Clean Code, модульне тестування (Pytest, Mock, Fixtures).
3. **Problem Solving & Структури** — структури даних, алгоритми пошуку/сортування, обчислювальна складність Big-O.
4. **Web & FastAPI** — REST API, асинхронність (AsyncIO), Pydantic v2, Dependency Injection, Middleware.
5. **PostgreSQL & Бази даних** — нормалізація, індекси (B-Tree, GIN), транзакції, SQLAlchemy 2.0 Async, Alembic.
6. **Delivery & Безпека** — Docker, CI/CD, JWT-автентифікація, OWASP Top 10, CORS, rate limiting.
7. **AI у бекенді** — інтеграція LLM API, Function Calling, семантичний пошук та векторні бази (pgvector).
8. **Портфоліо та оффер** — підготовка резюме (DOU/Djinni), технічні мок-інтерв'ю, алгоритмічні запитання.

### 2. Інтерактивний навчальний процес
- **Покроковий переглядач уроків (Lesson Viewer)** — теорія розбита на невеликі кроки з виділенням коду та можливістю копіювання прикладів в один клік.
- **Робоча зона завдань (Task Workspace)**:
  - Редактор коду **CodeMirror 6** із підтримкою підсвічування синтаксису Python 3.12.
  - Запуск коду на сервері з виведенням stdout, stderr та коду повернення.
  - Чекліст критеріїв прийомки (Definition of Done).
  - Система прогресивних підказок (Hint 1 → Hint 2 → Hint 3) без передчасних спойлерів.
  - Оцінка складності (Self-Rating 1–5) для алгоритму інтервального повторення.
- **Інтервальне повторення (SM-2 Spaced Repetition)**:
  - Автоматичне планування карток на основі кривої забування Еббінгауза.
  - Випадковий джитер (Fuzzing ±5%) для рівномірного розподілу навантаження.
  - Щоденна черга карток із якісною шкалою оцінки (0–5).
- **Банк запитань для співбесід (Interview Prep)**:
  - Збірка реальних технічних питань за категоріями (Python, SQL, Web, Async, System Design).
  - Приховані еталонні відповіді з поясненням критеріїв оцінювання рекрутерами.
  - Трекінг прогресу підготовки та запуск мок-інтерв'ю з AI.
- **Особисті нотатки (Notes)** — Markdown-нотатки з миттєвим пошуком та фільтрацією.
- **Дашборд кандидата (Readiness Analytics)**:
  - Метрика готовності до офферу (Readiness Score): 40% Практика + 30% Квізи + 20% Retention + 10% Співбесіди.
  - Тижнева активність (7-денний графік навчального часу).
  - Слабкі та сильні сторони з рекомендацією наступного кроку.

### 3. Персональний ШІ-Наставник (AI Mentor)
- Повна інтеграція з локальним шлюзом **OmniRoute** (`http://localhost:20128/v1`).
- За замовчуванням підтримує флагманську модель `auto/claude-opus` із резервними моделями `deepseek-chat` та `auto/claude-sonnet`.
- Локальний семантичний RAG-пошук по базі знань курсу (`intfloat/multilingual-e5-small` + `pgvector`).
- Швидкі сценарії: розбір коду, моделювання технічного інтерв'ю, пояснення архітектурних рішень.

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
│   │   │   ├── content/      # 8 YAML-модулів навчальної програми та seed-завантажувач
│   │   │   ├── db/           # SQLAlchemy 2.0 моделі та Alembic-міграції
│   │   │   └── services/     # SM-2 алгоритм, аналітика готовності, RAG
│   │   └── tests/            # Набір автотестів Pytest
│   ├── web/                  # Next.js 16 клієнт
│   │   ├── app/              # App Router (dashboard, roadmap, modules, lessons, tasks, reviews, interviews, mentor, notes, settings)
│   │   ├── components/       # UI-компоненти, layout, CodeEditor
│   │   └── lib/              # API-клієнт, Zustand стори, TypeScript типи
│   └── sandbox/              # Безпечний ізольований runner коду
├── .github/workflows/        # CI/CD пайплайн
└── docker-compose.yml        # Мультиконтейнерна конфігурація
```

---

## 📄 Ліцензія
MIT License. Створено з метою допомогти кожному вмотивованому українському розробнику здобути фундаментальні інженерні знання та отримати омріяний оффер.
