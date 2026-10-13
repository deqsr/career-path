export interface NoteTemplate {
  id: string;
  icon: string;
  title: string;
  badge: string;
  description: string;
  content: string;
}

export const NOTE_TEMPLATES: NoteTemplate[] = [
  {
    id: "blank",
    icon: "📝",
    title: "Порожній документ",
    badge: "Чистий аркуш",
    description: "Створити чисту порожню нотатку без будь-якого попереднього тексту.",
    content: "",
  },
  {
    id: "insight",
    icon: "💡",
    title: "Архітектурний інсайт",
    badge: "System Design",
    description: "Для фіксації архітектурних рішень, компромісів (trade-offs) та патернів проектування.",
    content: `## 💡 Ключовий архітектурний інсайт

> **Суть рішення:** Коротко сформулюйте концепцію в одному реченні.

### 🎯 Контекст та проблема
- Яку технічну чи бізнесову проблему ми вирішували?
- Чому стандартний або наївний підхід не спрацював?

### ⚖️ Інженерні компроміси (Trade-offs)
| Варіант рішення | Переваги | Недоліки / Ціна |
|---|---|---|
| Варіант A (обрано) | Висока швидкість, O(1) вибірка | Додаткове споживання RAM |
| Варіант B (відкинуто) | Простота реалізації | Блокування бази даних |

### 💻 Зразок реалізації
\`\`\`python
# Патерн реалізації рішення
class ServiceArchitecture:
    def __init__(self):
        self._cache = {}

    def process(self, payload: dict) -> bool:
        # Логіка обробки
        return True
\`\`\`

### 📌 Висновок для продакшну
- Що обов'язково контролювати в моніторингу (метрики, алерти)?
`,
  },
  {
    id: "bugfix",
    icon: "🐛",
    title: "Post-Mortem багу",
    badge: "Debugging",
    description: "Структурований розбір інциденту: симптоми, коренева причина, виправлення та захист.",
    content: `## 🐛 Розбір інциденту (Post-Mortem)

> **Статус:** Виправлено у продакшні | **Вплив:** Помилка 500 для 2% користувачів

### 🔍 Симптоми та виявлення
- **Повідомлення про помилку:** \`TypeError: 'NoneType' object is not subscriptable\`
- **Де виникло:** Ендпоінт \`/api/v1/orders/checkout\` під час високого навантаження.

### 🧠 Першопричина (Root Cause)
Чому це сталося? Застосуйте техніку 5 Whys:
1. Сесія користувача виявилася \`None\`.
2. Ретрай запиту відбувся після таймауту Redis.
3. Клієнтський код не перевіряв статус валідності токена перед запитом до БД.

### 🛠️ Виправлення (Fix)
\`\`\`python
# Було (з багом):
user_id = session["user_id"]

# Стало (надійно):
if not session or "user_id" not in session:
    raise UnauthorizedException("Сесія застаріла або недійсна")
user_id = session["user_id"]
\`\`\`

### 🛡️ Превентивні заходи
- [ ] Додано інтеграційний тест на випадок відсутності сесії
- [ ] Налаштовано сповіщення в Sentry при сплеску 401/500 помилок
- [ ] Оновлено документацію для команди
`,
  },
  {
    id: "cheatsheet",
    icon: "⚡",
    title: "Шпаргалка команд та API",
    badge: "Cheatsheet",
    description: "Швидкий довідник CLI команд, параметрів, конфігурацій та корисних викликів.",
    content: `## ⚡ Шпаргалка команд та конфігурацій

### 🚀 Запуск та керування сервером
\`\`\`bash
# Запуск FastAPI з автоматичним перезавантаженням
uv run uvicorn app.main:app --port 8000 --reload

# Запуск фонового воркера Celery
celery -A app.worker worker --loglevel=info

# Запуск тестів з покриттям коду
pytest --cov=app --cov-report=term-missing
\`\`\`

### 📊 Таблиця ключових параметрів
| Прапорець / Параметр | Призначення | Приклад значення |
|---|---|---|
| \`--reload\` | Гаряче перезавантаження при зміні .py файлів | Для локальної розробки |
| \`--workers\` | Кількість паралельних Uvicorn процесів | \`--workers 4\` (для prod) |
| \`--log-level\` | Деталізація системного логу | \`debug\`, \`info\`, \`warning\` |

> 💡 **Порада:** Для перевірки працездатності завжди використовуйте \`curl -i http://localhost:8000/health\`.
`,
  },
  {
    id: "interview",
    icon: "🎯",
    title: "Питання на співбесіду",
    badge: "Interview Prep",
    description: "Підготовка до технічного інтерв'ю з моделлю STAR та ключовими акцентами.",
    content: `## 🎯 Питання для технічного інтерв'ю

> **Тема:** Як влаштовано механізм ... у Python / PostgreSQL?

### ❓ Формулювання питання
- Що запитує інтерв'юер? *(наприклад: різниця між генераторами та списками, як працює GIL, що таке ізоляція транзакцій)*

### 🏆 Модельна відповідь за методом STAR
- **Situation (Ситуація):** В проекті з обробкою 10 ГБ файлів закінчувалася пам'ять.
- **Task (Задача):** Зменшити споживання RAM без уповільнення обробки.
- **Action (Дія):** Замість завантаження всього списку в пам'ять переписав функцію на генератор з \`yield\`.
- **Result (Результат):** Споживання пам'яті впало з 8 ГБ до 15 МБ, процес перестав падати з OOM.

### 🚩 Червоні прапорці (Чого не слід казати):
- ❌ *"Я просто скопіював код зі StackOverflow"*
- ❌ *"Генератори працюють швидше за списки"* (насправді вони економлять пам'ять, але швидкість ітерації співставна)

### 💡 Ключові терміни для згадки:
- Ледачі обчислення (Lazy evaluation)
- Протокол ітератора (\`__iter__\`, \`__next__\`)
- Генераторні вирази
`,
  },
  {
    id: "checklist",
    icon: "✅",
    title: "Інженерний чек-лист",
    badge: "Checklist",
    description: "Інтерактивний список перевірки релізу, Pull Request або безпеки сервісу.",
    content: `## ✅ Інженерний чек-лист перед релізом

### 🧪 Тести та якість коду
- [ ] Усі модульні тести проходять успішно (\`pytest\`)
- [ ] Лінтинг без зауважень (\`ruff check .\`)
- [ ] Перевірка типів без помилок (\`mypy .\`)

### 🔒 Безпека та конфігурація
- [ ] Відсутні секрети, паролі чи API-ключі у вихідному коді
- [ ] Змінні середовища налаштовані у \`.env.example\`
- [ ] Валідація вхідних даних через Pydantic захищає від ін'єкцій

### 🚀 Продакшн та моніторинг
- [ ] Налаштовано healthcheck ендпоінт (\`/health\`)
- [ ] Логування містить \`trace_id\` для відстеження запитів
- [ ] Створено міграцію бази даних Alembic (без ручних змін у схемі)
`,
  },
];

export const EMOJI_PALETTE = [
  "📝", "💡", "⚡", "🐛", "🎯", "🚀", "📚", "⚙️", "🧠", "🔍",
  "📌", "🛠️", "🛡️", "📊", "🔥", "💎", "💻", "🌐", "✅", "🎓",
];

export const MODULE_OPTIONS = [
  { id: "python-core", label: "01. Python Core", color: "bg-blue-50 text-blue-700 border-blue-200" },
  { id: "engineering-habits", label: "02. Інженерні звички", color: "bg-emerald-50 text-emerald-700 border-emerald-200" },
  { id: "problem-solving", label: "03. Задачі й алгоритми", color: "bg-amber-50 text-amber-700 border-amber-200" },
  { id: "web-api", label: "04. Web та FastAPI", color: "bg-indigo-50 text-indigo-700 border-indigo-200" },
  { id: "postgresql", label: "05. PostgreSQL та БД", color: "bg-sky-50 text-sky-700 border-sky-200" },
  { id: "delivery-security", label: "06. Delivery та безпека", color: "bg-rose-50 text-rose-700 border-rose-200" },
  { id: "ai-backend", label: "07. AI у бекенді", color: "bg-purple-50 text-purple-700 border-purple-200" },
  { id: "async-architecture", label: "08. Асинхронність & Redis", color: "bg-orange-50 text-orange-700 border-orange-200" },
  { id: "portfolio-job", label: "09. Портфоліо та оффер", color: "bg-teal-50 text-teal-700 border-teal-200" },
];

/**
 * Strips raw markdown syntax into clean, human-readable plaintext
 * for cards and snippet previews (no ugly pipes, hashes, or backticks).
 */
export function stripMarkdown(md: string): string {
  if (!md) return "";
  return md
    // Replace code blocks with comment or preview
    .replace(/```[\w-]*\n?([\s\S]*?)```/g, (_, code) => {
      const firstLine = code.trim().split("\n")[0] || "";
      return firstLine.startsWith("#") || firstLine.startsWith("//")
        ? firstLine
        : "Код...";
    })
    // Replace tables cleanly
    .replace(/\|([^\n]+)\|/g, (_, row) => {
      if (row.includes("---")) return "";
      const cells = row.split("|").map((c: string) => c.trim()).filter(Boolean);
      return cells.join(" • ");
    })
    // Remove headings, blockquotes, bold/italic, backticks
    .replace(/^[#>-]+\s*/gm, "")
    .replace(/[*_~`]/g, "")
    // Remove checkbox markers
    .replace(/\[[ xX]\]\s*/g, "")
    // Collapse multi-spaces and newlines
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts or detects emoji icon from title or template.
 */
export function extractNoteIcon(title: string): string {
  if (!title) return "📝";
  const trimmed = title.trim();
  // Check if first character is emoji
  const emojiRegex = /^(\p{Extended_Pictographic}|\p{Emoji_Presentation})/u;
  const match = trimmed.match(emojiRegex);
  if (match) return match[1];

  const lower = trimmed.toLowerCase();
  if (lower.includes("інсайт") || lower.includes("ідея")) return "💡";
  if (lower.includes("баг") || lower.includes("помилк") || lower.includes("fix") || lower.includes("mortem")) return "🐛";
  if (lower.includes("шпаргалк") || lower.includes("команд") || lower.includes("api") || lower.includes("cli")) return "⚡";
  if (lower.includes("інтерв") || lower.includes("співбесід") || lower.includes("star")) return "🎯";
  if (lower.includes("чек-лист") || lower.includes("checklist") || lower.includes("todo")) return "✅";
  if (lower.includes("база") || lower.includes("sql") || lower.includes("postgres")) return "🗄️";
  if (lower.includes("тест") || lower.includes("pytest")) return "🧪";
  return "📝";
}

/**
 * Removes leading emoji from title for clean input editing.
 */
export function stripLeadingEmoji(title: string): string {
  if (!title) return "";
  // This also drives a controlled text input. Trimming here consumes each
  // trailing space as it is typed, so the learner cannot separate words.
  return title.replace(/^(\p{Extended_Pictographic}|\p{Emoji_Presentation})\s*/u, "");
}

/**
 * Formats ISO date to friendly Ukrainian relative or localized time.
 */
export function formatFriendlyDate(dateStr?: string): string {
  if (!dateStr) return "";
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const isToday =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();

    if (isToday) {
      const hours = d.getHours().toString().padStart(2, "0");
      const minutes = d.getMinutes().toString().padStart(2, "0");
      return `Сьогодні, ${hours}:${minutes}`;
    }

    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    const isYesterday =
      d.getDate() === yesterday.getDate() &&
      d.getMonth() === yesterday.getMonth() &&
      d.getFullYear() === yesterday.getFullYear();

    if (isYesterday) {
      const hours = d.getHours().toString().padStart(2, "0");
      const minutes = d.getMinutes().toString().padStart(2, "0");
      return `Вчора, ${hours}:${minutes}`;
    }

    return d.toLocaleDateString("uk-UA", { day: "numeric", month: "short" });
  } catch {
    return "";
  }
}
