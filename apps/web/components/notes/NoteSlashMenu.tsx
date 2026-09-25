import * as React from "react";
import {
  Heading1,
  Heading2,
  Heading3,
  Code2,
  Terminal,
  Database,
  CheckSquare,
  Lightbulb,
  AlertTriangle,
  Table,
  Quote,
  Minus,
  List,
} from "lucide-react";

export interface SlashCommandItem {
  id: string;
  title: string;
  subtitle: string;
  icon: React.ReactNode;
  insertText: string;
}

export const SLASH_COMMANDS: SlashCommandItem[] = [
  {
    id: "h1",
    title: "Великий заголовок (H1)",
    subtitle: "Головна секція або назва блоку",
    icon: <Heading1 className="w-4 h-4 text-indigo-600" />,
    insertText: "\n# Заголовок\n",
  },
  {
    id: "h2",
    title: "Підзаголовок (H2)",
    subtitle: "Основний підрозділ",
    icon: <Heading2 className="w-4 h-4 text-indigo-500" />,
    insertText: "\n## Підрозділ\n",
  },
  {
    id: "h3",
    title: "Дрібний заголовок (H3)",
    subtitle: "Тематичний підпункт",
    icon: <Heading3 className="w-4 h-4 text-stone-600" />,
    insertText: "\n### Пункт\n",
  },
  {
    id: "code-python",
    title: "Блок коду Python",
    subtitle: "З підсвіткою синтаксису Python",
    icon: <Code2 className="w-4 h-4 text-emerald-600" />,
    insertText: "\n```python\n# Ваш Python код\ndef example():\n    return True\n```\n",
  },
  {
    id: "code-bash",
    title: "Команда терміналу (Bash)",
    subtitle: "CLI команди та скрипти",
    icon: <Terminal className="w-4 h-4 text-amber-600" />,
    insertText: "\n```bash\n# Команда терміналу\ncurl -i http://localhost:8000/health\n```\n",
  },
  {
    id: "code-sql",
    title: "Запит SQL (PostgreSQL)",
    subtitle: "Структура бази даних та запити",
    icon: <Database className="w-4 h-4 text-sky-600" />,
    insertText: "\n```sql\nSELECT * FROM users WHERE is_active = true;\n```\n",
  },
  {
    id: "todo",
    title: "Чек-лист (To-Do)",
    subtitle: "Завдання з можливістю відмітки",
    icon: <CheckSquare className="w-4 h-4 text-rose-500" />,
    insertText: "\n- [ ] Завдання 1\n- [ ] Завдання 2\n",
  },
  {
    id: "callout-insight",
    title: "Виділений інсайт (Callout)",
    subtitle: "Важливий висновок або порада",
    icon: <Lightbulb className="w-4 h-4 text-amber-500" />,
    insertText: "\n> 💡 **Ключовий інсайт:** \n> Сформулюйте сутність патерну або рішення тут.\n",
  },
  {
    id: "callout-warning",
    title: "Застереження (Warning)",
    subtitle: "Підводний камінь або небезпека",
    icon: <AlertTriangle className="w-4 h-4 text-rose-500" />,
    insertText: "\n> ⚠️ **Зверніть увагу:** \n> Опишіть потенційну помилку або обмеження.\n",
  },
  {
    id: "table",
    title: "Таблиця параметрів",
    subtitle: "Зручне порівняння або перелік аргументів",
    icon: <Table className="w-4 h-4 text-purple-600" />,
    insertText: "\n| Параметр | Тип | Опис |\n|---|---|---|\n| key | str | Назва конфігурації |\n| timeout | int | Таймаут у секундах |\n",
  },
  {
    id: "quote",
    title: "Цитата або принцип",
    subtitle: "Цитата з книги або стандарт PEP",
    icon: <Quote className="w-4 h-4 text-stone-500" />,
    insertText: "\n> \"Просте краще, ніж складне.\" — The Zen of Python\n",
  },
  {
    id: "list",
    title: "Маркований список",
    subtitle: "Перелік пунктів або вимог",
    icon: <List className="w-4 h-4 text-stone-600" />,
    insertText: "\n- Перший пункт\n- Другий пункт\n- Третій пункт\n",
  },
  {
    id: "divider",
    title: "Роздільна лінія",
    subtitle: "Візуальний роздільник блоків",
    icon: <Minus className="w-4 h-4 text-stone-400" />,
    insertText: "\n---\n",
  },
];

interface NoteSlashMenuProps {
  filterText: string;
  onSelect: (item: SlashCommandItem) => void;
  onClose: () => void;
}

export function NoteSlashMenu({ filterText, onSelect, onClose }: NoteSlashMenuProps) {
  const filtered = React.useMemo(() => {
    const q = filterText.toLowerCase().replace(/^\//, "").trim();
    if (!q) return SLASH_COMMANDS;
    return SLASH_COMMANDS.filter(
      (cmd) =>
        cmd.title.toLowerCase().includes(q) ||
        cmd.subtitle.toLowerCase().includes(q) ||
        cmd.id.includes(q)
    );
  }, [filterText]);

  const [selectedIndex, setSelectedIndex] = React.useState(0);

  React.useEffect(() => {
    setSelectedIndex(0);
  }, [filtered.length]);

  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1) % Math.max(1, filtered.length));
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        setSelectedIndex((prev) => (prev - 1 + filtered.length) % Math.max(1, filtered.length));
      } else if (e.key === "Enter" && filtered.length > 0) {
        e.preventDefault();
        onSelect(filtered[selectedIndex]);
      } else if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [filtered, selectedIndex, onSelect, onClose]);

  if (filtered.length === 0) return null;

  return (
    <div className="absolute z-50 mt-1 w-72 bg-white rounded-2xl shadow-xl border border-stone-200 overflow-hidden text-xs max-h-72 overflow-y-auto animate-in fade-in zoom-in-95 duration-100 p-1.5 space-y-0.5">
      <div className="px-2.5 py-1.5 text-[10px] font-bold uppercase tracking-wider text-stone-400">
        Швидкі команди (натисніть Enter або оберіть)
      </div>
      {filtered.map((item, idx) => (
        <button
          key={item.id}
          type="button"
          onClick={() => onSelect(item)}
          className={`w-full text-left px-2.5 py-2 rounded-xl flex items-center gap-3 transition-colors ${
            idx === selectedIndex
              ? "bg-indigo-50 text-indigo-950 font-semibold"
              : "text-stone-700 hover:bg-stone-50"
          }`}
        >
          <div className="w-7 h-7 rounded-lg bg-stone-100 flex items-center justify-center shrink-0">
            {item.icon}
          </div>
          <div className="flex-1 min-w-0">
            <div className="font-semibold text-stone-900 truncate">{item.title}</div>
            <div className="text-[10px] text-stone-400 truncate">{item.subtitle}</div>
          </div>
        </button>
      ))}
    </div>
  );
}
