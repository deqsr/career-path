"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/api";
import { NoteDetail, NoteQuizQuestion } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Modal } from "@/components/ui/Modal";
import {
  Search,
  Plus,
  Trash2,
  Pin,
  PinOff,
  Brain,
  Tag,
  BookOpen,
  Calendar,
  CheckCircle2,
  HelpCircle,
  Eye,
  Edit3,
  Sparkles,
  ArrowRight,
  Filter,
  Check,
} from "lucide-react";

const MODULE_OPTIONS = [
  { id: "python-core", label: "Python: впевнена база" },
  { id: "engineering-habits", label: "Інженерні звички" },
  { id: "problem-solving", label: "Задачі й алгоритми" },
  { id: "web-api", label: "Web та FastAPI" },
  { id: "postgresql", label: "PostgreSQL та бази даних" },
  { id: "delivery-security", label: "Delivery та безпека" },
  { id: "ai-backend", label: "AI у бекенді" },
  { id: "portfolio-job", label: "Портфоліо та оффер" },
];

export default function NotesPage() {
  const [notes, setNotes] = React.useState<NoteDetail[]>([]);
  const [selectedNoteId, setSelectedNoteId] = React.useState<string | null>(null);
  const [search, setSearch] = React.useState("");
  const [selectedModuleFilter, setSelectedModuleFilter] = React.useState<string>("all");
  const [onlyPinned, setOnlyPinned] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);

  // Editor State
  const [title, setTitle] = React.useState("");
  const [contentMarkdown, setContentMarkdown] = React.useState("");
  const [nodeId, setNodeId] = React.useState<string>("");
  const [tags, setTags] = React.useState<string[]>([]);
  const [tagInput, setTagInput] = React.useState("");
  const [isPinned, setIsPinned] = React.useState(false);
  const [previewMode, setPreviewMode] = React.useState(false);
  const [isSaving, setIsSaving] = React.useState(false);

  // Active Recall Quiz State
  const [isQuizOpen, setIsQuizOpen] = React.useState(false);
  const [isLoadingQuiz, setIsLoadingQuiz] = React.useState(false);
  const [quizQuestions, setQuizQuestions] = React.useState<NoteQuizQuestion[]>([]);
  const [quizRationale, setQuizRationale] = React.useState("");
  const [quizCurrentIdx, setQuizCurrentIdx] = React.useState(0);
  const [quizSelectedOption, setQuizSelectedOption] = React.useState<number | null>(null);
  const [quizScore, setQuizScore] = React.useState(0);
  const [quizCompleted, setQuizCompleted] = React.useState(false);

  const populateEditor = React.useCallback((note: NoteDetail) => {
    setTitle(note.title);
    setContentMarkdown(note.content_markdown);
    setNodeId(note.node_id || "");
    setTags(note.tags || []);
    setIsPinned(Boolean(note.is_pinned));
    setPreviewMode(false);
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

  const handleSelectNote = (note: NoteDetail) => {
    setSelectedNoteId(note.id);
    populateEditor(note);
  };

  const handleCreateNew = () => {
    const newNoteTemplate = {
      title: "Новий конспект",
      content_markdown: "## Ключові концепції\n\n- Важливий термін — це пояснення його суті для продакшну.\n- Архітектурний патерн вирішує проблему...\n\n```python\n# Приклад використання у реальному бекенді\n```\n",
      node_id: selectedModuleFilter !== "all" ? selectedModuleFilter : "python-core",
      tags: ["python"],
      is_pinned: false,
    };

    api.createNote(newNoteTemplate).then((created) => {
      setNotes((prev) => [created, ...prev]);
      setSelectedNoteId(created.id);
      populateEditor(created);
    });
  };

  const handleSaveCurrent = async () => {
    if (!selectedNoteId) return;
    setIsSaving(true);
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
    } catch (err) {
      console.error(err);
    } finally {
      setIsSaving(false);
    }
  };

  const handleDelete = async (idToDelete: string) => {
    if (!confirm("Ви впевнені, що хочете видалити цю нотатку?")) return;
    try {
      await api.deleteNote(idToDelete);
      const remaining = notes.filter((n) => n.id !== idToDelete);
      setNotes(remaining);
      if (remaining.length > 0) {
        setSelectedNoteId(remaining[0].id);
        populateEditor(remaining[0]);
      } else {
        setSelectedNoteId(null);
        setTitle("");
        setContentMarkdown("");
      }
    } catch (err) {
      console.error(err);
    }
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

  // Launch Active Recall Quiz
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
      alert(err.message || "Помилка формування квізу");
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
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-stone-200 pb-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-stone-900 tracking-tight">
            Інженерні Нотатки
          </h1>
          <p className="text-stone-500 text-xs sm:text-sm mt-1">
            Ваш персональний конспект для підготовки до офферу: прив'язка до модулів, теги та режим Active Recall.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Button
            onClick={handleOpenQuiz}
            disabled={notes.length === 0}
            className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs sm:text-sm shadow-xs"
          >
            <Brain className="w-4 h-4 mr-1.5" />
            🧠 Квіз за моїми нотатками
          </Button>

          <Button
            onClick={handleCreateNew}
            variant="secondary"
            className="bg-white border-stone-300 text-stone-700 hover:bg-stone-50 font-medium text-xs sm:text-sm shadow-xs"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Нова нотатка
          </Button>
        </div>
      </div>

      {/* Main Workspace: 2-column Notion layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Column: Note Explorer & Filters (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          <Card className="p-4 bg-white border-stone-200 shadow-xs space-y-3 rounded-2xl">
            {/* Search */}
            <div className="relative">
              <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Пошук нотаток або #тегів..."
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
                className="bg-stone-100 text-stone-600 px-2.5 py-1 rounded-lg text-xs font-medium border-none focus:ring-1 focus:ring-indigo-500 cursor-pointer"
              >
                <option value="all">Усі модулі</option>
                {MODULE_OPTIONS.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </Card>

          {/* Notes List */}
          <div className="space-y-2 max-h-[600px] overflow-y-auto pr-1">
            {filteredNotes.length === 0 ? (
              <div className="text-center py-10 px-4 bg-stone-50/60 rounded-2xl border border-dashed border-stone-200 text-stone-500 text-xs">
                Нотаток не знайдено. Створіть новий конспект!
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
                    className={`w-full text-left p-3.5 rounded-xl border transition-all ${
                      isSelected
                        ? "bg-indigo-50/40 border-indigo-300 shadow-2xs"
                        : "bg-white border-stone-200 hover:border-stone-300 hover:bg-stone-50/50"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2 mb-1">
                      <h4
                        className={`text-sm font-semibold truncate ${
                          isSelected ? "text-indigo-900" : "text-stone-900"
                        }`}
                      >
                        {n.title || "Без назви"}
                      </h4>
                      {n.is_pinned && (
                        <Pin className="w-3.5 h-3.5 text-amber-500 shrink-0 fill-current" />
                      )}
                    </div>

                    <p className="text-xs text-stone-500 line-clamp-2 leading-relaxed mb-2">
                      {n.content_markdown.replace(/[#*`_]/g, "")}
                    </p>

                    <div className="flex flex-wrap items-center gap-1.5">
                      {moduleName && (
                        <span className="text-[10px] bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded font-medium">
                          {moduleName}
                        </span>
                      )}
                      {n.tags &&
                        n.tags.slice(0, 2).map((t) => (
                          <span
                            key={t}
                            className="text-[10px] bg-indigo-50 text-indigo-700 px-1.5 py-0.5 rounded font-medium"
                          >
                            #{t}
                          </span>
                        ))}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right Column: Notion-Grade Editor & Preview (8 cols) */}
        <div className="lg:col-span-8">
          {selectedNote ? (
            <Card className="p-6 bg-white border-stone-200 shadow-xs space-y-5 rounded-2xl">
              {/* Header: Title, Module, Pin, Actions */}
              <div className="space-y-3 border-b border-stone-100 pb-4">
                <div className="flex items-center justify-between gap-3">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    placeholder="Назва нотатки..."
                    className="text-xl sm:text-2xl font-bold text-stone-900 w-full bg-transparent focus:outline-none placeholder-stone-300"
                  />

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => setIsPinned(!isPinned)}
                      className={`p-2 rounded-lg border text-xs font-medium transition-colors ${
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
                      className="p-2 rounded-lg border border-stone-200 text-stone-400 hover:text-rose-600 hover:border-rose-200 transition-colors"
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
                      className="bg-stone-50 text-stone-800 font-medium px-2 py-1 rounded border border-stone-200 focus:outline-none"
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

              {/* Editor Tabs & Toolbar */}
              <div className="flex items-center justify-between text-xs border-b border-stone-100 pb-2">
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => setPreviewMode(false)}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                      !previewMode
                        ? "bg-stone-100 text-stone-900 font-semibold"
                        : "text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    Редагування (Markdown)
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewMode(true)}
                    className={`px-3 py-1.5 rounded-lg font-medium transition-all ${
                      previewMode
                        ? "bg-stone-100 text-stone-900 font-semibold"
                        : "text-stone-500 hover:text-stone-900"
                    }`}
                  >
                    Попередній перегляд
                  </button>
                </div>

                <div className="text-stone-400 text-[11px]">
                  Оновлено: {new Date(selectedNote.updated_at).toLocaleDateString()}
                </div>
              </div>

              {/* Content Area */}
              {previewMode ? (
                <div className="prose prose-stone max-w-none text-stone-800 min-h-[350px] p-2 leading-relaxed text-sm">
                  <ReactMarkdown remarkPlugins={[remarkGfm]}>
                    {contentMarkdown || "_Нотатка порожня..._"}
                  </ReactMarkdown>
                </div>
              ) : (
                <textarea
                  value={contentMarkdown}
                  onChange={(e) => setContentMarkdown(e.target.value)}
                  rows={16}
                  placeholder="Пишіть важливі деталі, корисні правила та коди тут..."
                  className="w-full font-mono text-xs sm:text-sm text-stone-800 bg-stone-50/50 p-4 rounded-xl border border-stone-200 focus:outline-none focus:ring-1 focus:ring-indigo-500 leading-relaxed resize-y"
                />
              )}

              {/* Bottom Actions */}
              <div className="flex items-center justify-between pt-2">
                <Button
                  onClick={handleSaveCurrent}
                  disabled={isSaving}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs sm:text-sm shadow-xs"
                >
                  <Check className="w-4 h-4 mr-1.5" />
                  {isSaving ? "Збереження..." : "Зберегти зміни"}
                </Button>

                <Button
                  onClick={handleOpenQuiz}
                  variant="secondary"
                  className="bg-white border-stone-200 text-indigo-600 hover:bg-indigo-50 font-medium text-xs sm:text-sm"
                >
                  <Brain className="w-4 h-4 mr-1.5" />
                  Перевірити себе за цією нотаткою
                </Button>
              </div>
            </Card>
          ) : (
            <Card className="p-12 text-center text-stone-500 bg-stone-50/50 border-stone-200 rounded-2xl">
              <p>Оберіть нотатку ліворуч або створіть нову!</p>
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
              <div className="w-8 h-8 border-2 border-indigo-600 border-t-transparent rounded-full animate-spin mx-auto"></div>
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
    </div>
  );
}
