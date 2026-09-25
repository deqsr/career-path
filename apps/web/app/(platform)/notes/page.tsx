"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { NoteDetail, NoteQuizQuestion } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { MarkdownView } from "@/components/ui/MarkdownView";
import {
  Search,
  Plus,
  Trash2,
  Pin,
  Brain,
  Tag,
  BookOpen,
  CheckCircle2,
  Sparkles,
  ArrowRight,
  Check,
  Columns,
  Eye,
  Edit3,
  Bold,
  Italic,
  Code,
  List,
  Heading2,
  Quote,
  FileCode2,
  Folder,
  FolderOpen,
  Lightbulb,
  Bug,
  HelpCircle,
  Clock,
} from "lucide-react";

const MODULE_OPTIONS = [
  { id: "python-core", label: "01. Python Core" },
  { id: "engineering-habits", label: "02. Інженерні звички" },
  { id: "problem-solving", label: "03. Задачі й алгоритми" },
  { id: "web-api", label: "04. Web та FastAPI" },
  { id: "postgresql", label: "05. PostgreSQL та БД" },
  { id: "delivery-security", label: "06. Delivery та безпека" },
  { id: "ai-backend", label: "07. AI у бекенді" },
  { id: "async-architecture", label: "08. Асинхронність & Redis" },
  { id: "portfolio-job", label: "09. Портфоліо та оффер" },
];

const TEMPLATES = [
  {
    id: "insight",
    title: "💡 Архітектурний інсайт",
    content: "## Ключовий висновок\n\n- Короткий опис концепції своїми словами...\n\n### Чому це важливо у продакшні\n- Зменшує латентність / захищає пам'ять...\n\n```python\n# Приклад гарного паттерну\n```\n",
  },
  {
    id: "bugfix",
    title: "🐛 Рішення багу (Post-Mortem)",
    content: "## Опис проблеми\n- Симптоми помилки: `Error trace...`\n\n## Першопричина (Root Cause)\n- Чому виник баг...\n\n## Рішення (Fix)\n```python\n# Виправлений код\n```\n",
  },
  {
    id: "interview",
    title: "🎯 Питання на співбесіду",
    content: "## Питання\n- Як працює ... під капотом?\n\n## Модельна відповідь (STAR)\n- **Концепція:** ...\n- **Ключові деталі:** ...\n- **Червоні прапорці:** чого не казати...",
  },
  {
    id: "cheatsheet",
    title: "⚡ Шпаргалка команд / API",
    content: "## Корисні команди\n\n```bash\n# Команда 1\n# Команда 2\n```\n\n| Параметр | Опис | Приклад |\n|---|---|---|\n| `--reload` | Гаряче перезавантаження | `uvicorn app:main --reload` |\n",
  },
];

export default function NotesPage() {
  const [notes, setNotes] = React.useState<NoteDetail[]>([]);
  const [selectedNoteId, setSelectedNoteId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [selectedModuleFilter, setSelectedModuleFilter] = React.useState<string>("all");
  const [onlyPinned, setOnlyPinned] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);

  // Quick Capture state
  const [quickTitle, setQuickTitle] = React.useState("");
  const [quickModule, setQuickModule] = React.useState("python-core");

  // Editor State
  const [title, setTitle] = React.useState("");
  const [contentMarkdown, setContentMarkdown] = React.useState("");
  const [nodeId, setNodeId] = React.useState<string>("");
  const [tags, setTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState("");
  const [isPinned, setIsPinned] = React.useState(false);
  const [viewMode, setViewMode] = React.useState<"edit" | "split" | "preview">("split");
  const [saveStatus, setSaveStatus] = React.useState<"saved" | "saving" | "unsaved">("saved");

  // Active Recall Quiz State
  const [isQuizOpen, setIsQuizOpen] = React.useState(false);
  const [isLoadingQuiz, setIsLoadingQuiz] = React.useState(false);
  const [quizQuestions, setQuizQuestions] = React.useState<NoteQuizQuestion[]>([]);
  const [quizRationale, setQuizRationale] = React.useState("");
  const [quizCurrentIdx, setQuizCurrentIdx] = React.useState(0);
  const [quizSelectedOption, setQuizSelectedOption] = React.useState<number | null>(null);
  const [quizScore, setQuizScore] = React.useState(0);
  const [quizCompleted, setQuizCompleted] = React.useState(false);

  // Custom Dialog States
  const [deleteTargetId, setDeleteTargetId] = React.useState<string | null>(null);
  const [isDeleting, setIsDeleting] = React.useState(false);
  const [alertInfo, setAlertInfo] = React.useState<{ title: string; message: string } | null>(null);

  const textareaRef = React.useRef<HTMLTextAreaElement>(null);
  const autoSaveTimerRef = React.useRef<NodeJS.Timeout | null>(null);

  const populateEditor = React.useCallback((note: NoteDetail) => {
    setTitle(note.title);
    setContentMarkdown(note.content_markdown || "");
    setNodeId(note.node_id || "");
    setTags(note.tags || []);
    setIsPinned(Boolean(note.is_pinned));
    setSaveStatus("saved");
  }, []);

  const loadNotes = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.notes();
      const loaded = data.notes || [];
      setNotes(loaded);
      if (loaded.length > 0 && !selectedNoteId) {
        setSelectedNoteId(loaded[0].id);
        populateEditor(loaded[0]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setIsLoading(false);
    }
  }, [selectedNoteId, populateEditor]);

  React.useEffect(() => {
    loadNotes();
  }, [loadNotes]);

  // Debounced Autosave effect
  React.useEffect(() => {
    if (!selectedNoteId) return;

    const currentNote = notes.find((n) => n.id === selectedNoteId);
    if (!currentNote) return;

    const hasChanges =
      title !== currentNote.title ||
      contentMarkdown !== currentNote.content_markdown ||
      nodeId !== (currentNote.node_id || "") ||
      JSON.stringify(tags) !== JSON.stringify(currentNote.tags || []) ||
      isPinned !== Boolean(currentNote.is_pinned);

    if (!hasChanges) return;

    setSaveStatus("unsaved");
    if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);

    autoSaveTimerRef.current = setTimeout(async () => {
      setSaveStatus("saving");
      try {
        const updated = await api.updateNote(selectedNoteId, {
          title: title || "Без назви",
          content_markdown: contentMarkdown,
          node_id: nodeId || null,
          tags,
          is_pinned: isPinned,
        });

        setNotes((prev) =>
          prev.map((n) => (n.id === selectedNoteId ? { ...n, ...updated } : n))
        );
        setSaveStatus("saved");
      } catch (err) {
        console.error("Autosave error:", err);
        setSaveStatus("unsaved");
      }
    }, 1200);

    return () => {
      if (autoSaveTimerRef.current) clearTimeout(autoSaveTimerRef.current);
    };
  }, [title, contentMarkdown, nodeId, tags, isPinned, selectedNoteId, notes]);

  const handleSelectNote = (note: NoteDetail) => {
    setSelectedNoteId(note.id);
    populateEditor(note);
  };

  // Quick Capture handler
  const handleQuickCapture = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickTitle.trim()) return;

    try {
      const created = await api.createNote({
        title: quickTitle.trim(),
        content_markdown: `## ${quickTitle.trim()}\n\n- Запишіть ваші думки, формули чи приклади тут...\n`,
        node_id: quickModule,
        tags: [quickModule.replace("-", "")],
        is_pinned: false,
      });

      setNotes((prev) => [created, ...prev]);
      setSelectedNoteId(created.id);
      populateEditor(created);
      setQuickTitle("");
    } catch (err) {
      console.error(err);
    }
  };

  // Create from template
  const handleCreateWithTemplate = async (templateId: string) => {
    const tmpl = TEMPLATES.find((t) => t.id === templateId) || TEMPLATES[0];
    try {
      const created = await api.createNote({
        title: tmpl.title,
        content_markdown: tmpl.content,
        node_id: selectedModuleFilter !== "all" ? selectedModuleFilter : "python-core",
        tags: ["engineering"],
        is_pinned: false,
      });

      setNotes((prev) => [created, ...prev]);
      setSelectedNoteId(created.id);
      populateEditor(created);
    } catch (err) {
      console.error(err);
    }
  };

  const handleDelete = (idToDelete: string) => {
    setDeleteTargetId(idToDelete);
  };

  const confirmDeleteAction = async () => {
    if (!deleteTargetId) return;
    setIsDeleting(true);
    try {
      await api.deleteNote(deleteTargetId);
      const remaining = notes.filter((n) => n.id !== deleteTargetId);
      setNotes(remaining);
      if (remaining.length > 0) {
        setSelectedNoteId(remaining[0].id);
        populateEditor(remaining[0]);
      } else {
        setSelectedNoteId(null);
        setTitle("");
        setContentMarkdown("");
      }
      setDeleteTargetId(null);
    } catch (err: unknown) {
      const error = err as Error;
      setAlertInfo({
        title: "Помилка видалення",
        message: error.message || "Не вдалося видалити нотатку. Спробуйте ще раз.",
      });
    } finally {
      setIsDeleting(false);
    }
  };

  // Markdown formatting helpers
  const insertMarkdown = (prefix: string, suffix: string = "") => {
    const textarea = textareaRef.current;
    if (!textarea) return;

    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = contentMarkdown.substring(start, end);
    const replacement = `${prefix}${selectedText || "текст"}${suffix}`;

    const newContent =
      contentMarkdown.substring(0, start) + replacement + contentMarkdown.substring(end);
    setContentMarkdown(newContent);

    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(
        start + prefix.length,
        start + prefix.length + (selectedText.length || 5)
      );
    }, 0);
  };

  const handleAddTag = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" || e.key === ",") {
      e.preventDefault();
      const val = tagInput.trim().replace(/^#/, "");
      if (val && !tags.includes(val)) {
        setTags([...tags, val]);
      }
      setTagInput("");
    }
  };

  const handleRemoveTag = (tagToRemove: string) => {
    setTags(tags.filter((t) => t !== tagToRemove));
  };

  // Active Recall Quiz
  const handleOpenQuiz = async () => {
    setIsQuizOpen(true);
    setIsLoadingQuiz(true);
    setQuizCompleted(false);
    setQuizCurrentIdx(0);
    setQuizSelectedOption(null);
    setQuizScore(0);

    try {
      const res = await api.getNotesQuiz(
        selectedNoteId || undefined,
        selectedModuleFilter !== "all" ? selectedModuleFilter : undefined
      );
      setQuizQuestions(res.questions || []);
      setQuizRationale(res.active_recall_rationale || "");
    } catch (err: any) {
      setAlertInfo({
        title: "Помилка формування квізу",
        message: err.message || "Не вдалося сформувати активний recall-тест за нотатками.",
      });
      setIsQuizOpen(false);
    } finally {
      setIsLoadingQuiz(false);
    }
  };

  const handleQuizAnswer = (optionIdx: number) => {
    if (quizSelectedOption !== null) return;
    setQuizSelectedOption(optionIdx);
    const curr = quizQuestions[quizCurrentIdx];
    if (optionIdx === curr.correct_index) {
      setQuizScore((prev) => prev + 1);
    }
  };

  const handleQuizNext = () => {
    if (quizCurrentIdx < quizQuestions.length - 1) {
      setQuizCurrentIdx((prev) => prev + 1);
      setQuizSelectedOption(null);
    } else {
      setQuizCompleted(true);
    }
  };

  // Filter notes
  const filteredNotes = notes.filter((n) => {
    const matchesSearch =
      n.title.toLowerCase().includes(search.toLowerCase()) ||
      n.content_markdown.toLowerCase().includes(search.toLowerCase()) ||
      (n.tags && n.tags.some((t) => t.toLowerCase().includes(search.toLowerCase())));
    const matchesModule =
      selectedModuleFilter === "all" || n.node_id === selectedModuleFilter;
    const matchesPinned = !onlyPinned || n.is_pinned;
    return matchesSearch && matchesModule && matchesPinned;
  });

  const selectedNote = notes.find((n) => n.id === selectedNoteId);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Header & Quick Capture Bar */}
      <div className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-100 text-xs font-semibold text-emerald-800 mb-1">
              <Sparkles className="w-3.5 h-3.5" />
              Notion-Grade Knowledge Base
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
              Інженерний щоденник та нотатки
            </h1>
            <p className="text-stone-500 text-xs sm:text-sm mt-1">
              Зберігайте патерни, конспекти, рішення багів та готуйтеся до інтерв'ю через Active Recall.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <Button
              onClick={handleOpenQuiz}
              disabled={notes.length === 0}
              className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs sm:text-sm shadow-xs"
            >
              <Brain className="w-4 h-4 mr-1.5" />
              🧠 Active Recall Квіз (+15 XP)
            </Button>
          </div>
        </div>

        {/* Quick Capture Input Form */}
        <form
          onSubmit={handleQuickCapture}
          className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2 p-2 bg-white border border-stone-200 rounded-2xl shadow-xs"
        >
          <div className="flex-1 flex items-center gap-2 px-3">
            <Lightbulb className="w-4 h-4 text-amber-500 shrink-0" />
            <input
              type="text"
              value={quickTitle}
              onChange={(e) => setQuickTitle(e.target.value)}
              placeholder="Швидкий інсайт або нова тема нотатки... (Натисніть Enter для збереження)"
              className="w-full text-xs sm:text-sm bg-transparent focus:outline-none placeholder-stone-400 text-stone-900"
            />
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <select
              value={quickModule}
              onChange={(e) => setQuickModule(e.target.value)}
              className="bg-stone-50 text-stone-700 text-xs font-medium px-3 py-2 rounded-xl border border-stone-200 focus:outline-none cursor-pointer"
            >
              {MODULE_OPTIONS.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.label}
                </option>
              ))}
            </select>

            <Button
              type="submit"
              disabled={!quickTitle.trim()}
              className="bg-stone-900 hover:bg-stone-800 text-white text-xs font-semibold px-4 py-2 rounded-xl shrink-0"
            >
              <Plus className="w-4 h-4 mr-1" /> Додати
            </Button>
          </div>
        </form>

        {/* Quick Templates Strip */}
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-stone-400 font-medium">Швидкі шаблони:</span>
          {TEMPLATES.map((tmpl) => (
            <button
              key={tmpl.id}
              type="button"
              onClick={() => handleCreateWithTemplate(tmpl.id)}
              className="px-2.5 py-1 rounded-lg bg-stone-100/80 hover:bg-stone-200 text-stone-700 font-medium transition-colors border border-stone-200/50"
            >
              {tmpl.title}
            </button>
          ))}
        </div>
      </div>

      {/* Main Workspace Layout (Sidebar + Editor) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Explorer, Search & Notes List (4 cols) */}
        <div className="lg:col-span-4 space-y-3">
          <Card className="p-3.5 bg-white border-stone-200 shadow-xs space-y-3 rounded-2xl">
            {/* Search Input */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Пошук за текстом або #тегом..."
                className="w-full pl-9 pr-3 py-2 bg-stone-50 text-xs sm:text-sm border border-stone-200 rounded-xl focus:outline-none focus:ring-1 focus:ring-indigo-500 text-stone-900"
              />
            </div>

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5 pt-1">
              <button
                type="button"
                onClick={() => setOnlyPinned(!onlyPinned)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-all flex items-center gap-1 ${
                  onlyPinned
                    ? "bg-amber-100 text-amber-800 border border-amber-300"
                    : "bg-stone-100 text-stone-600 hover:bg-stone-200"
                }`}
              >
                <Pin className="w-3 h-3" />
                Закріплені
              </button>

              <select
                value={selectedModuleFilter}
                onChange={(e) => setSelectedModuleFilter(e.target.value)}
                className="bg-stone-100 text-stone-700 px-2.5 py-1 rounded-lg text-xs font-medium border-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="all">Усі модулі ({notes.length})</option>
                {MODULE_OPTIONS.map((m) => {
                  const count = notes.filter((n) => n.node_id === m.id).length;
                  return (
                    <option key={m.id} value={m.id}>
                      {m.label} ({count})
                    </option>
                  );
                })}
              </select>
            </div>
          </Card>

          {/* Notes List */}
          <div className="space-y-2 max-h-[640px] overflow-y-auto pr-1">
            {filteredNotes.length === 0 ? (
              <div className="text-center py-12 px-4 bg-stone-50/70 rounded-2xl border border-dashed border-stone-200 text-stone-500 text-xs space-y-2">
                <Lightbulb className="w-6 h-6 mx-auto text-amber-500 opacity-60" />
                <p className="font-semibold text-stone-700">Нотаток не знайдено</p>
                <p className="text-stone-400">
                  Використайте поле швидкого додавання вгорі або оберіть шаблон.
                </p>
              </div>
            ) : (
              filteredNotes.map((n) => {
                const isSelected = n.id === selectedNoteId;
                const moduleName = MODULE_OPTIONS.find((m) => m.id === n.node_id)?.label;

                return (
                  <button
                    key={n.id}
                    onClick={() => handleSelectNote(n)}
                    type="button"
                    className={`w-full text-left p-3.5 rounded-2xl border transition-all ${
                      isSelected
                        ? "bg-indigo-50/50 border-indigo-300 shadow-2xs"
                        : "bg-white border-stone-200 hover:border-stone-300 hover:bg-stone-50/50 shadow-2xs"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4
                        className={`text-sm font-bold truncate ${
                          isSelected ? "text-indigo-950" : "text-stone-900"
                        }`}
                      >
                        {n.title || "Без назви"}
                      </h4>
                      {n.is_pinned && (
                        <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0 fill-current" />
                      )}
                    </div>

                    <p className="text-xs text-stone-500 line-clamp-2 leading-relaxed mb-2.5">
                      {n.content_markdown
                        ? n.content_markdown.replace(/[#*`_]/g, "").slice(0, 100)
                        : "Порожня нотатка..."}
                    </p>

                    <div className="flex flex-wrap items-center justify-between gap-1 text-[10px]">
                      <div className="flex flex-wrap items-center gap-1">
                        {moduleName && (
                          <span className="bg-stone-100 text-stone-700 px-1.5 py-0.5 rounded font-medium">
                            {moduleName.split(". ")[1] || moduleName}
                          </span>
                        )}
                        {n.tags &&
                          n.tags.slice(0, 2).map((t) => (
                            <span
                              key={t}
                              className="bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-medium"
                            >
                              #{t}
                            </span>
                          ))}
                      </div>

                      <span className="text-stone-400">
                        {n.updated_at ? new Date(n.updated_at).toLocaleDateString() : ""}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Notion-Grade Editor, Markdown Toolbar & Split View (8 cols) */}
        <div className="lg:col-span-8">
          {selectedNote ? (
            <Card className="p-5 sm:p-6 bg-white border-stone-200 shadow-xs space-y-4 rounded-2xl">
              {/* Header: Title, Autosave Status, Pin & Delete */}
              <div className="space-y-3 border-b border-stone-100 pb-4">
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Назва нотатки..."
                    className="text-xl sm:text-2xl font-extrabold text-stone-900 w-full bg-transparent focus:outline-none placeholder-stone-300"
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    {/* Autosave status indicator */}
                    <span
                      className={`text-xs px-2.5 py-1 rounded-lg font-medium transition-all ${
                        saveStatus === "saving"
                          ? "bg-amber-50 text-amber-700 animate-pulse"
                          : saveStatus === "saved"
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-stone-100 text-stone-500"
                      }`}
                    >
                      {saveStatus === "saving"
                        ? "Збереження..."
                        : saveStatus === "saved"
                        ? "Збережено ✓"
                        : "Зміни внесено"}
                    </span>

                    <button
                      type="button"
                      onClick={() => setIsPinned(!isPinned)}
                      className={`p-2 rounded-xl border text-xs font-medium transition-colors ${
                        isPinned
                          ? "bg-amber-50 text-amber-600 border-amber-200"
                          : "bg-white text-stone-400 border-stone-200 hover:text-stone-700"
                      }`}
                      title={isPinned ? "Відкріпити" : "Закріпити зверху"}
                    >
                      <Pin className={`w-4 h-4 ${isPinned ? "fill-current" : ""}`} />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleDelete(selectedNote.id)}
                      className="p-2 rounded-xl border border-stone-200 text-stone-400 hover:text-rose-600 hover:border-rose-200 transition-colors"
                      title="Видалити нотатку"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Metadata Row: Module, Tags */}
                <div className="flex flex-wrap items-center gap-3 text-xs">
                  <div className="flex items-center gap-1.5 text-stone-500">
                    <BookOpen className="w-3.5 h-3.5 text-stone-400" />
                    <span>Модуль:</span>
                    <select
                      value={nodeId}
                      onChange={(e) => setNodeId(e.target.value)}
                      className="bg-stone-50 text-stone-800 font-semibold px-2.5 py-1 rounded-lg border border-stone-200 focus:outline-none"
                    >
                      <option value="">Не прив'язано</option>
                      {MODULE_OPTIONS.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.label}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Tags Input */}
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Tag className="w-3.5 h-3.5 text-stone-400" />
                    {tags.map((t) => (
                      <span
                        key={t}
                        className="inline-flex items-center gap-1 bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-md font-medium text-xs"
                      >
                        #{t}
                        <button
                          type="button"
                          onClick={() => handleRemoveTag(t)}
                          className="hover:text-indigo-900"
                        >
                          ×
                        </button>
                      </span>
                    ))}
                    <input
                      type="text"
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleAddTag}
                      placeholder="+ додати #тег..."
                      className="w-24 text-xs bg-transparent focus:outline-none placeholder-stone-400"
                    />
                  </div>
                </div>
              </div>

              {/* Formatting Toolbar & View Mode Switcher */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-2">
                {/* Markdown buttons */}
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => insertMarkdown("**", "**")}
                    className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg"
                    title="Жирний (**текст**)"
                  >
                    <Bold className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("*", "*")}
                    className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg"
                    title="Курсив (*текст*)"
                  >
                    <Italic className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("## ")}
                    className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg"
                    title="Заголовок H2"
                  >
                    <Heading2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("`", "`")}
                    className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg"
                    title="Інлайн код (`код`)"
                  >
                    <Code className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("```python\n", "\n```\n")}
                    className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg"
                    title="Блок Python коду"
                  >
                    <FileCode2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("- ")}
                    className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg"
                    title="Список"
                  >
                    <List className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => insertMarkdown("> 💡 **Інсайт:** ")}
                    className="p-1.5 text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg"
                    title="Callout інсайт"
                  >
                    <Quote className="w-3.5 h-3.5" />
                  </button>
                </div>

                {/* View Mode Tabs */}
                <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl text-xs">
                  <button
                    type="button"
                    onClick={() => setViewMode("edit")}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                      viewMode === "edit"
                        ? "bg-white text-stone-900 shadow-2xs font-semibold"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <Edit3 className="w-3.5 h-3.5 inline mr-1" />
                    Редактор
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("split")}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                      viewMode === "split"
                        ? "bg-white text-stone-900 shadow-2xs font-semibold"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <Columns className="w-3.5 h-3.5 inline mr-1" />
                    Split View
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode("preview")}
                    className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                      viewMode === "preview"
                        ? "bg-white text-stone-900 shadow-2xs font-semibold"
                        : "text-stone-600 hover:text-stone-900"
                    }`}
                  >
                    <Eye className="w-3.5 h-3.5 inline mr-1" />
                    Перегляд
                  </button>
                </div>
              </div>

              {/* Dynamic Content Area: Edit, Split or Preview */}
              <div className="min-h-[420px]">
                {viewMode === "edit" && (
                  <textarea
                    ref={textareaRef}
                    value={contentMarkdown}
                    onChange={(e) => setContentMarkdown(e.target.value)}
                    rows={18}
                    placeholder="Пишіть інженерні нотатки, приклади коду або конспекти уроків тут..."
                    className="w-full font-mono text-xs sm:text-sm text-stone-900 bg-stone-50/50 p-4 rounded-xl border border-stone-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed resize-y"
                  />
                )}

                {viewMode === "preview" && (
                  <div className="min-h-[420px] p-4 bg-stone-50/30 rounded-xl border border-stone-100 leading-relaxed text-sm">
                    <MarkdownView
                      content={contentMarkdown || "_Нотатка порожня. Почніть писати текст у вкладці Редактор..._"}
                    />
                  </div>
                )}

                {viewMode === "split" && (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-stretch">
                    <textarea
                      ref={textareaRef}
                      value={contentMarkdown}
                      onChange={(e) => setContentMarkdown(e.target.value)}
                      rows={18}
                      placeholder="Markdown текст..."
                      className="w-full font-mono text-xs text-stone-900 bg-stone-50/50 p-3.5 rounded-xl border border-stone-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed resize-none h-[440px]"
                    />
                    <div className="p-3.5 bg-stone-50/30 rounded-xl border border-stone-200/80 leading-relaxed text-xs overflow-y-auto h-[440px]">
                      <MarkdownView
                        content={contentMarkdown || "_Попередній перегляд з'явиться тут..._"}
                      />
                    </div>
                  </div>
                )}
              </div>

              {/* Bottom Actions Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100">
                <div className="text-stone-400 text-xs flex items-center gap-1.5">
                  <Clock className="w-3.5 h-3.5" />
                  <span>Останнє оновлення: {new Date().toLocaleTimeString()}</span>
                </div>

                <Button
                  onClick={handleOpenQuiz}
                  variant="secondary"
                  className="bg-white border-stone-200 text-indigo-600 hover:bg-indigo-50 font-medium text-xs sm:text-sm shadow-2xs"
                >
                  <Brain className="w-4 h-4 mr-1.5" />
                  Перевірити знання за цією нотаткою
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-16 text-center text-stone-500 bg-stone-50/50 border-stone-200 rounded-2xl space-y-3">
              <Lightbulb className="w-8 h-8 text-amber-500 mx-auto opacity-70" />
              <h3 className="font-bold text-stone-800 text-base">Оберіть нотатку зі списку ліворуч</h3>
              <p className="text-xs text-stone-500 max-w-sm mx-auto">
                Або скористайтеся верхнім полем швидкого введення, щоб зберегти свій інженерний інсайт прямо зараз.
              </p>
            </Card>
          )}
        </div>
      </div>

      {/* Active Recall Quiz Modal */}
      <Modal
        isOpen={isQuizOpen}
        onClose={() => setIsQuizOpen(false)}
        title="🧠 Active Recall: Квіз за вашими нотатками"
      >
        <div className="space-y-6">
          {isLoadingQuiz ? (
            <div className="text-center py-12 space-y-3">
              <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto" />
              <p className="text-sm text-stone-600">Аналізуємо ваші нотатки та формуємо запитання...</p>
            </div>
          ) : quizQuestions.length === 0 ? (
            <div className="text-center py-8 space-y-3">
              <p className="text-stone-600 text-sm">
                У ваших нотатках ще недостатньо тексту для побудови запитань. Додайте більше визначень та інсайтів!
              </p>
              <Button onClick={() => setIsQuizOpen(false)} variant="secondary">
                Зрозуміло
              </Button>
            </div>
          ) : quizCompleted ? (
            /* Completed Screen */
            <div className="text-center py-8 space-y-4">
              <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-bold text-stone-900">
                Квіз завершено: {quizScore} з {quizQuestions.length} правильно!
              </h3>
              <p className="text-stone-600 text-sm leading-relaxed max-w-md mx-auto">
                Ви успішно активували нейронні зв'язки. Повторне тестування через декілька днів зробить ці знання автоматичними на будь-якому технічному інтерв'ю.
              </p>
              <Button
                onClick={() => setIsQuizOpen(false)}
                className="bg-indigo-600 text-white font-semibold shadow-xs"
              >
                Повернутися до нотаток
              </Button>
            </div>
          ) : (
            /* Question Step */
            <div className="space-y-5">
              {/* Scientific Rationale Banner */}
              <div className="p-3.5 bg-indigo-50/60 rounded-xl border border-indigo-100 text-xs text-indigo-900 leading-relaxed">
                {quizRationale}
              </div>

              {/* Progress */}
              <div className="flex items-center justify-between text-xs font-semibold text-stone-500">
                <span>
                  Запитання {quizCurrentIdx + 1} з {quizQuestions.length}
                </span>
                <span>Поточний рахунок: {quizScore}</span>
              </div>

              {/* Question Prompt */}
              <h4 className="text-base sm:text-lg font-bold text-stone-900 leading-snug">
                {quizQuestions[quizCurrentIdx].prompt}
              </h4>

              {/* Options */}
              <div className="space-y-2.5">
                {quizQuestions[quizCurrentIdx].options.map((opt, oIdx) => {
                  const isChosen = quizSelectedOption === oIdx;
                  const isCorrect = oIdx === quizQuestions[quizCurrentIdx].correct_index;

                  let style = "bg-white border-stone-200 hover:border-indigo-300 text-stone-800";
                  if (quizSelectedOption !== null) {
                    if (isCorrect) {
                      style = "bg-emerald-50 border-emerald-500 text-emerald-900 font-semibold";
                    } else if (isChosen) {
                      style = "bg-rose-50 border-rose-400 text-rose-900";
                    } else {
                      style = "bg-stone-50 border-stone-200 text-stone-400";
                    }
                  }

                  return (
                    <button
                      key={oIdx}
                      type="button"
                      onClick={() => handleQuizAnswer(oIdx)}
                      disabled={quizSelectedOption !== null}
                      className={`w-full text-left p-3.5 rounded-xl border text-xs sm:text-sm transition-all flex items-start gap-2.5 ${style}`}
                    >
                      <span className="font-bold shrink-0">{String.fromCharCode(65 + oIdx)}.</span>
                      <span>{opt}</span>
                    </button>
                  );
                })}
              </div>

              {/* Explanation after answering */}
              {quizSelectedOption !== null && (
                <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-700 space-y-1 animate-fadeIn">
                  <span className="font-bold text-stone-900 block">Пояснення за вашим конспектом:</span>
                  <p>{quizQuestions[quizCurrentIdx].explanation}</p>
                </div>
              )}

              {/* Next Button */}
              {quizSelectedOption !== null && (
                <div className="text-right pt-2">
                  <Button
                    onClick={handleQuizNext}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs sm:text-sm"
                  >
                    {quizCurrentIdx < quizQuestions.length - 1 ? (
                      <>
                        Наступне запитання <ArrowRight className="w-4 h-4 ml-1.5" />
                      </>
                    ) : (
                      "Показати результати"
                    )}
                  </Button>
                </div>
              )}
            </div>
          )}
        </div>
      </Modal>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={Boolean(deleteTargetId)}
        onClose={() => setDeleteTargetId(null)}
        onConfirm={confirmDeleteAction}
        title="Видалити інженерну нотатку?"
        description="Цю дію неможливо скасувати. Нотатка буде безповоротно видалена з вашої персональної бази знань."
        confirmText="Видалити нотатку"
        cancelText="Скасувати"
        variant="danger"
        iconType="trash"
        isLoading={isDeleting}
      />

      {/* Alert Dialog */}
      <ConfirmDialog
        isOpen={Boolean(alertInfo)}
        onClose={() => setAlertInfo(null)}
        onConfirm={() => setAlertInfo(null)}
        title={alertInfo?.title || "Повідомлення"}
        description={alertInfo?.message || ""}
        confirmText="Зрозуміло"
        cancelText=""
        variant="info"
        iconType="warning"
      />
    </div>
  );
}
