"use client";

import * as React from "react";
import Link from "next/link";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { api } from "@/lib/api";
import { InterviewQuestion } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import {
  Brain,
  Search,
  CheckCircle,
  Eye,
  EyeOff,
  Sparkles,
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  Award,
  Clock,
  Send,
  Building2,
  Check,
  Zap,
  Target,
} from "lucide-react";

const CATEGORIES = [
  { id: "all", label: "Усі теми" },
  { id: "python", label: "Python Core 3.14" },
  { id: "sql", label: "PostgreSQL & Бази даних" },
  { id: "web", label: "FastAPI & Web Архітектура" },
  { id: "async", label: "AsyncIO & Concurrency" },
  { id: "system-design", label: "System Design & DevOps" },
];

const GRADES = [
  { id: "all", label: "Всі рівні" },
  { id: "Junior", label: "Junior" },
  { id: "Strong Junior", label: "Strong Junior" },
];

type SimulatorState = {
  [questionId: string]: {
    isActive: boolean;
    timeLeft: number;
    isRunning: boolean;
    draft: string;
    isFinished: boolean;
  };
};

export default function InterviewsPage() {
  const [questions, setQuestions] = React.useState<InterviewQuestion[]>([]);
  const [selectedCategory, setSelectedCategory] = React.useState("all");
  const [selectedGrade, setSelectedGrade] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [revealedIds, setRevealedIds] = React.useState<Record<string, boolean>>({});
  const [practicedData, setPracticedData] = React.useState<
    Record<string, { rating: number; done: boolean }>
  >({});
  const [isLoading, setIsLoading] = React.useState(true);
  const [simulators, setSimulators] = React.useState<SimulatorState>({});

  React.useEffect(() => {
    setIsLoading(true);
    api.getInterviewQuestions(
      selectedCategory === "all" ? undefined : selectedCategory,
      selectedGrade === "all" ? undefined : selectedGrade
    )
      .then((data) => setQuestions(data || []))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [selectedCategory, selectedGrade]);

  // Global interval timer for all active running simulators
  React.useEffect(() => {
    const interval = setInterval(() => {
      setSimulators((prev) => {
        let changed = false;
        const next: SimulatorState = { ...prev };

        for (const [qId, sim] of Object.entries(prev)) {
          if (sim.isRunning && sim.timeLeft > 0) {
            changed = true;
            next[qId] = {
              ...sim,
              timeLeft: sim.timeLeft - 1,
            };
          } else if (sim.isRunning && sim.timeLeft <= 0) {
            changed = true;
            next[qId] = {
              ...sim,
              isRunning: false,
              isFinished: true,
            };
            setRevealedIds((rev) => ({ ...rev, [qId]: true }));
          }
        }

        return changed ? next : prev;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, []);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const startSimulator = (id: string) => {
    setSimulators((prev) => ({
      ...prev,
      [id]: {
        isActive: true,
        timeLeft: 120, // 2 minutes
        isRunning: true,
        draft: prev[id]?.draft || "",
        isFinished: false,
      },
    }));
  };

  const toggleTimer = (id: string) => {
    setSimulators((prev) => {
      const cur = prev[id];
      if (!cur) return prev;
      return {
        ...prev,
        [id]: {
          ...cur,
          isRunning: !cur.isRunning,
        },
      };
    });
  };

  const resetTimer = (id: string) => {
    setSimulators((prev) => {
      const cur = prev[id];
      if (!cur) return prev;
      return {
        ...prev,
        [id]: {
          ...cur,
          timeLeft: 120,
          isRunning: true,
          isFinished: false,
        },
      };
    });
  };

  const finishSimulator = (id: string) => {
    setSimulators((prev) => {
      const cur = prev[id];
      if (!cur) return prev;
      return {
        ...prev,
        [id]: {
          ...cur,
          isRunning: false,
          isFinished: true,
        },
      };
    });
    setRevealedIds((prev) => ({ ...prev, [id]: true }));
  };

  const handleSelfRating = async (id: string, rating: number) => {
    const sim = simulators[id];
    const duration = sim ? 120 - sim.timeLeft : 120;
    const draft = sim?.draft || "";

    try {
      await api.practiceInterviewQuestion(id, {
        duration_seconds: Math.max(15, duration),
        self_rating: rating,
        draft_answer: draft,
      });

      setPracticedData((prev) => ({
        ...prev,
        [id]: { rating, done: true },
      }));
    } catch (err) {
      console.error(err);
    }
  };

  const filteredQuestions = questions.filter((q) => {
    const matchesSearch =
      q.question.toLowerCase().includes(search.toLowerCase()) ||
      q.model_answer.toLowerCase().includes(search.toLowerCase()) ||
      q.category.toLowerCase().includes(search.toLowerCase());
    return matchesSearch;
  });

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-indigo-600 mb-2">
          <Brain className="w-5 h-5 text-indigo-600" />
          <span className="text-xs font-bold uppercase tracking-wider">
            Кар'єрна підготовка до співбесід
          </span>
        </div>
        <h1 className="text-3xl font-extrabold text-stone-900 tracking-tight">
          Симулятор та банк технічних запитань
        </h1>
        <p className="text-stone-600 text-sm sm:text-base mt-2 max-w-3xl leading-relaxed">
          Практикуйте реальні технічні та поведінкові запитання на посаду Junior / Strong Junior Python Backend.
          Використовуйте 2-хвилинний таймер для формулювання думок, структуруйте відповідь за методом{" "}
          <strong className="text-stone-900 font-semibold">STAR</strong> та вивчайте підступні «Red Flags» інтерв'юерів.
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="space-y-4">
        <div className="flex flex-col md:flex-row gap-4 justify-between items-start md:items-center">
          {/* Category Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full scrollbar-none">
            {CATEGORIES.map((cat) => (
              <button
                key={cat.id}
                onClick={() => setSelectedCategory(cat.id)}
                className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                  selectedCategory === cat.id
                    ? "bg-indigo-600 text-white shadow-xs"
                    : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
                }`}
              >
                {cat.label}
              </button>
            ))}
          </div>

          {/* Search Input */}
          <div className="relative w-full md:w-64 shrink-0">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Пошук запитання чи теми..."
              className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 transition-all"
            />
          </div>
        </div>

        {/* Grade Filters */}
        <div className="flex items-center gap-2 text-xs text-stone-600">
          <span className="font-medium text-stone-500">Грейд:</span>
          {GRADES.map((g) => (
            <button
              key={g.id}
              onClick={() => setSelectedGrade(g.id)}
              className={`px-2.5 py-1 rounded-lg font-medium transition-all ${
                selectedGrade === g.id
                  ? "bg-stone-900 text-white"
                  : "bg-stone-100 text-stone-600 hover:bg-stone-200/70"
              }`}
            >
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Questions List */}
      {isLoading ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-36 bg-stone-100 rounded-2xl border border-stone-200"></div>
          <div className="h-36 bg-stone-100 rounded-2xl border border-stone-200"></div>
          <div className="h-36 bg-stone-100 rounded-2xl border border-stone-200"></div>
        </div>
      ) : filteredQuestions.length > 0 ? (
        <div className="space-y-5">
          {filteredQuestions.map((q) => {
            const isRevealed = !!revealedIds[q.id];
            const sim = simulators[q.id];
            const practiced = practicedData[q.id];

            const formatTime = (seconds: number) => {
              const m = Math.floor(seconds / 60);
              const s = seconds % 60;
              return `${m}:${s < 10 ? "0" : ""}${s}`;
            };

            return (
              <Card
                key={q.id}
                className={`p-6 transition-all border ${
                  sim?.isActive ? "border-indigo-300 ring-2 ring-indigo-50" : "border-stone-200 hover:border-stone-300"
                }`}
              >
                {/* Meta Header */}
                <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant="neutral">
                      {CATEGORIES.find((c) => c.id === q.category)?.label || q.category}
                    </Badge>

                    <span
                      className={`text-xs font-semibold px-2 py-0.5 rounded ${
                        q.grade === "Strong Junior"
                          ? "bg-purple-50 text-purple-700 border border-purple-200"
                          : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                      }`}
                    >
                      {q.grade || "Junior"}
                    </span>

                    <span className="inline-flex items-center gap-1 text-xs text-stone-500 bg-stone-50 border border-stone-200/80 px-2 py-0.5 rounded">
                      <Building2 className="w-3 h-3 text-stone-400" />
                      {q.company_type || "Fintech / Product SaaS"}
                    </span>

                    {practiced?.done && (
                      <span className="inline-flex items-center text-xs font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded">
                        <Check className="w-3 h-3 mr-1" />
                        Відпрацьовано ({practiced.rating}/3)
                      </span>
                    )}
                  </div>

                  {/* Top Right Action Tools */}
                  <div className="flex items-center gap-2">
                    <Link
                      href={`/mentor?prompt=${encodeURIComponent(
                        `Проведи зі мною мок-інтерв'ю на тему: "${q.question}". Запитай мене, оціни мою відповідь та розкажи про пастки.`
                      )}`}
                    >
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-indigo-600 hover:bg-indigo-50 h-8 px-2.5 text-xs font-medium"
                      >
                        <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-500" />
                        Мок-інтерв'ю з ІІ
                      </Button>
                    </Link>

                    {!sim?.isActive && (
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => startSimulator(q.id)}
                        className="h-8 px-3 text-xs bg-indigo-50 text-indigo-700 border border-indigo-200 hover:bg-indigo-100"
                      >
                        <Zap className="w-3.5 h-3.5 mr-1.5 text-indigo-600" />
                        Симулятор (2 хв)
                      </Button>
                    )}
                  </div>
                </div>

                {/* Question Title */}
                <h3 className="text-base sm:text-lg font-bold text-stone-900 mb-3 leading-snug">
                  {q.question}
                </h3>

                {/* Interactive Simulator Section */}
                {sim?.isActive && (
                  <div className="mb-5 p-4 rounded-xl bg-stone-50 border border-stone-200 space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-stone-200">
                      <div className="flex items-center gap-2">
                        <div
                          className={`w-9 h-9 rounded-xl flex items-center justify-center font-mono font-bold text-sm border ${
                            sim.timeLeft <= 30
                              ? "bg-rose-50 text-rose-700 border-rose-200 animate-pulse"
                              : "bg-indigo-50 text-indigo-700 border-indigo-200"
                          }`}
                        >
                          {formatTime(sim.timeLeft)}
                        </div>
                        <div>
                          <div className="text-xs font-semibold text-stone-900">
                            Таймер відповіді на співбесіді
                          </div>
                          <div className="text-[11px] text-stone-500">
                            {sim.isRunning
                              ? "Час іде — формулюйте структуру відповіді в голос або чернетку"
                              : "Таймер на паузі"}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => toggleTimer(q.id)}
                          className="h-8 px-2.5 text-xs text-stone-700 hover:bg-white"
                        >
                          {sim.isRunning ? (
                            <>
                              <Pause className="w-3.5 h-3.5 mr-1 text-stone-500" /> Пауза
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5 mr-1 text-emerald-600" /> Продовжити
                            </>
                          )}
                        </Button>

                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => resetTimer(q.id)}
                          className="h-8 px-2.5 text-xs text-stone-500 hover:text-stone-800"
                        >
                          <RotateCcw className="w-3.5 h-3.5 mr-1" /> Скинути
                        </Button>

                        <Button
                          variant="primary"
                          size="sm"
                          onClick={() => finishSimulator(q.id)}
                          className="h-8 px-3 text-xs bg-indigo-600 text-white hover:bg-indigo-700"
                        >
                          <Check className="w-3.5 h-3.5 mr-1" /> Завершити та перевірити
                        </Button>
                      </div>
                    </div>

                    {/* Progress bar of timer */}
                    <div className="w-full bg-stone-200 h-1.5 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-1000 ${
                          sim.timeLeft <= 30 ? "bg-rose-500" : "bg-indigo-600"
                        }`}
                        style={{ width: `${(sim.timeLeft / 120) * 100}%` }}
                      />
                    </div>

                    {/* Private Draft Area */}
                    <div>
                      <label className="block text-xs font-semibold text-stone-700 mb-1.5">
                        Ваша приватна чернетка / план відповіді (як на білій дошці):
                      </label>
                      <textarea
                        value={sim.draft}
                        onChange={(e) =>
                          setSimulators((prev) => ({
                            ...prev,
                            [q.id]: { ...prev[q.id], draft: e.target.value },
                          }))
                        }
                        rows={3}
                        placeholder="Наприклад: 1. Визначення та призначення; 2. Кейс з практики; 3. Чому важливо уникати..."
                        className="w-full p-2.5 bg-white text-stone-900 text-xs font-sans rounded-lg border border-stone-200 focus:outline-hidden focus:border-indigo-500 focus:ring-1 focus:ring-indigo-500"
                      />
                    </div>
                  </div>
                )}

                {/* Model Answer Toggle */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => toggleReveal(q.id)}
                      className="text-xs font-medium bg-stone-100 hover:bg-stone-200/80 text-stone-800"
                    >
                      {isRevealed ? (
                        <>
                          <EyeOff className="w-3.5 h-3.5 mr-1.5" /> Сховати еталонну відповідь
                        </>
                      ) : (
                        <>
                          <Eye className="w-3.5 h-3.5 mr-1.5" /> Показати еталон та Red Flags
                        </>
                      )}
                    </Button>
                  </div>

                  {/* Expanded Model Answer & STAR Framework */}
                  {isRevealed && (
                    <div className="p-5 bg-stone-50 rounded-xl border border-stone-200 text-stone-800 leading-relaxed text-sm space-y-5 animate-fadeIn">
                      {/* Deep Dive Answer */}
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-900 mb-2">
                          <Target className="w-4 h-4 text-indigo-600" />
                          Еталонна інженерна відповідь:
                        </div>
                        <div className="prose prose-stone text-sm max-w-none bg-white p-4 rounded-lg border border-stone-200/80">
                          <ReactMarkdown remarkPlugins={[remarkGfm]}>{q.model_answer}</ReactMarkdown>
                        </div>
                      </div>

                      {/* Red Flags & Pitfalls */}
                      {q.red_flags && q.red_flags.length > 0 && (
                        <div className="p-4 bg-amber-50/80 rounded-lg border border-amber-200/80">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-900 mb-2">
                            <AlertTriangle className="w-4 h-4 text-amber-600" />
                            Пастки інтерв'юера / Red Flags (чого уникати):
                          </div>
                          <ul className="space-y-1.5 text-xs text-amber-950">
                            {q.red_flags.map((flag, idx) => (
                              <li key={idx} className="flex items-start gap-2">
                                <span className="text-rose-500 font-bold">✕</span>
                                <span>{flag}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}

                      {/* STAR Framework Story Example */}
                      {q.star_example && (
                        <div className="p-4 bg-indigo-50/70 rounded-lg border border-indigo-200/70">
                          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-indigo-900 mb-3">
                            <Award className="w-4 h-4 text-indigo-600" />
                            Приклад відповіді за методом STAR:
                          </div>
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                            <div className="bg-white p-2.5 rounded border border-indigo-100">
                              <span className="font-bold text-indigo-900 block mb-1">Situation (Ситуація):</span>
                              <span className="text-stone-700">{q.star_example.situation}</span>
                            </div>
                            <div className="bg-white p-2.5 rounded border border-indigo-100">
                              <span className="font-bold text-indigo-900 block mb-1">Task (Задача):</span>
                              <span className="text-stone-700">{q.star_example.task}</span>
                            </div>
                            <div className="bg-white p-2.5 rounded border border-indigo-100">
                              <span className="font-bold text-indigo-900 block mb-1">Action (Дія):</span>
                              <span className="text-stone-700">{q.star_example.action}</span>
                            </div>
                            <div className="bg-white p-2.5 rounded border border-indigo-100">
                              <span className="font-bold text-indigo-900 block mb-1">Result (Результат):</span>
                              <span className="text-stone-700">{q.star_example.result}</span>
                            </div>
                          </div>
                        </div>
                      )}

                      {/* Self-Rating Bar */}
                      <div className="pt-3 border-t border-stone-200">
                        <div className="text-xs font-bold text-stone-900 mb-2">
                          Оцініть власну відповідь (впливає на Readiness Score):
                        </div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[
                            { rating: 0, label: "0 • Не відповів", desc: "Розгубився або мовчав", color: "hover:bg-rose-50 hover:border-rose-300" },
                            { rating: 1, label: "1 • Слабко", desc: "Плутався в термінах", color: "hover:bg-amber-50 hover:border-amber-300" },
                            { rating: 2, label: "2 • Добре", desc: "Впевнено розкрив суть", color: "hover:bg-blue-50 hover:border-blue-300" },
                            { rating: 3, label: "3 • Ідеально", desc: "Згадав нюанси та Red Flags", color: "hover:bg-emerald-50 hover:border-emerald-300" },
                          ].map((btn) => (
                            <button
                              key={btn.rating}
                              onClick={() => handleSelfRating(q.id, btn.rating)}
                              className={`p-2.5 text-left rounded-lg border text-xs transition-all ${
                                practiced?.rating === btn.rating
                                  ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                                  : `bg-white text-stone-800 border-stone-200 ${btn.color}`
                              }`}
                            >
                              <div className="font-semibold">{btn.label}</div>
                              <div
                                className={`text-[11px] mt-0.5 ${
                                  practiced?.rating === btn.rating ? "text-indigo-100" : "text-stone-500"
                                }`}
                              >
                                {btn.desc}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      ) : (
        <Card className="p-12 text-center text-stone-500">
          <Brain className="w-8 h-8 text-stone-400 mx-auto mb-2" />
          <p className="font-semibold text-stone-800">Запитань не знайдено</p>
          <p className="text-xs text-stone-500 mt-1">Спробуйте змінити фільтр або пошуковий запит.</p>
        </Card>
      )}
    </div>
  );
}
