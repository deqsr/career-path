import * as React from "react";
import {
  Bold,
  Italic,
  Code,
  Heading1,
  Heading2,
  List,
  CheckSquare,
  Code2,
  Table,
  Lightbulb,
  Quote,
  Eye,
  Edit3,
  FileText,
  Sparkles,
  HelpCircle,
} from "lucide-react";

interface NoteEditorToolbarProps {
  onInsertText: (prefix: string, suffix?: string, defaultPlaceholder?: string) => void;
  viewMode: "edit" | "preview" | "raw";
  onChangeViewMode: (mode: "edit" | "preview" | "raw") => void;
  onOpenTemplates?: () => void;
}

export function NoteEditorToolbar({
  onInsertText,
  viewMode,
  onChangeViewMode,
  onOpenTemplates,
}: NoteEditorToolbarProps) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 p-1.5 bg-stone-50/80 border-b border-stone-200 text-xs">
      {/* Formatting & Insert Actions */}
      <div className="flex flex-wrap items-center gap-0.5">
        <button
          type="button"
          onClick={() => onInsertText("**", "**", "жирний текст")}
          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors"
          title="Жирний (**Ctrl+B**)"
        >
          <Bold className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onInsertText("*", "*", "курсив")}
          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors"
          title="Курсив (*текст*)"
        >
          <Italic className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onInsertText("`", "`", "код")}
          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors"
          title="Інлайн-код (`код`)"
        >
          <Code className="w-3.5 h-3.5" />
        </button>

        <div className="w-px h-4 bg-stone-200 mx-1" />

        <button
          type="button"
          onClick={() => onInsertText("\n# ", "\n", "Головний заголовок")}
          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors"
          title="Великий заголовок (H1)"
        >
          <Heading1 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onInsertText("\n## ", "\n", "Підзаголовок")}
          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors"
          title="Підзаголовок (H2)"
        >
          <Heading2 className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onInsertText("\n- ", "", "Пункт списку")}
          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors"
          title="Маркований список"
        >
          <List className="w-3.5 h-3.5" />
        </button>

        <button
          type="button"
          onClick={() => onInsertText("\n- [ ] ", "", "Завдання до виконання")}
          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors"
          title="Чек-лист (To-Do)"
        >
          <CheckSquare className="w-3.5 h-3.5 text-rose-600" />
        </button>

        <div className="w-px h-4 bg-stone-200 mx-1" />

        <button
          type="button"
          onClick={() =>
            onInsertText(
              "\n```python\n# Ваш Python код\ndef solution():\n    return True\n```\n",
              ""
            )
          }
          className="px-2 py-1 text-stone-700 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors flex items-center gap-1 font-medium text-[11px]"
          title="Блок коду Python"
        >
          <Code2 className="w-3.5 h-3.5 text-emerald-600" />
          <span>Код</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onInsertText(
              "\n> 💡 **Ключовий інсайт:** \n> Опишіть суть інженерного рішення...\n",
              ""
            )
          }
          className="px-2 py-1 text-stone-700 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors flex items-center gap-1 font-medium text-[11px]"
          title="Виділений інсайт"
        >
          <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
          <span>Інсайт</span>
        </button>

        <button
          type="button"
          onClick={() =>
            onInsertText(
              "\n| Параметр | Тип | Опис |\n|---|---|---|\n| id | UUID | Унікальний ідентифікатор |\n| title | str | Назва сутності |\n",
              ""
            )
          }
          className="px-2 py-1 text-stone-700 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors flex items-center gap-1 font-medium text-[11px]"
          title="Таблиця"
        >
          <Table className="w-3.5 h-3.5 text-purple-600" />
          <span>Таблиця</span>
        </button>

        <button
          type="button"
          onClick={() => onInsertText('\n> "Просте краще, ніж складне."\n', "")}
          className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-200/70 rounded-lg transition-colors"
          title="Цитата"
        >
          <Quote className="w-3.5 h-3.5" />
        </button>

        {onOpenTemplates && (
          <button
            type="button"
            onClick={onOpenTemplates}
            className="px-2 py-1 text-indigo-700 hover:text-indigo-900 hover:bg-indigo-50 rounded-lg transition-colors flex items-center gap-1 font-semibold text-[11px] ml-1"
            title="Шаблони"
          >
            <Sparkles className="w-3 h-3 text-amber-500" />
            <span>Шаблони</span>
          </button>
        )}
      </div>

      {/* View Mode Switcher */}
      <div className="flex items-center gap-0.5 bg-stone-200/70 p-0.5 rounded-xl text-xs">
        <button
          type="button"
          onClick={() => onChangeViewMode("edit")}
          className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1.5 ${
            viewMode === "edit"
              ? "bg-white text-stone-900 shadow-2xs font-semibold"
              : "text-stone-600 hover:text-stone-900"
          }`}
          title="Зручний візуальний редактор з швидкими командами"
        >
          <Edit3 className="w-3.5 h-3.5" />
          <span>Редактор</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeViewMode("preview")}
          className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1.5 ${
            viewMode === "preview"
              ? "bg-white text-stone-900 shadow-2xs font-semibold"
              : "text-stone-600 hover:text-stone-900"
          }`}
          title="Чистий перегляд з темними блоками коду та копіюванням"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Перегляд</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeViewMode("raw")}
          className={`px-2.5 py-1 rounded-lg font-medium transition-all flex items-center gap-1.5 ${
            viewMode === "raw"
              ? "bg-white text-stone-900 shadow-2xs font-semibold"
              : "text-stone-600 hover:text-stone-900"
          }`}
          title="Сирий вихідний код Markdown"
        >
          <FileText className="w-3.5 h-3.5" />
          <span>Markdown</span>
        </button>
      </div>
    </div>
  );
}
