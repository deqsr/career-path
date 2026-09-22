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
import { Input } from "@/components/ui/Input";
import {
  Brain,
  Search,
  CheckCircle,
  Eye,
  EyeOff,
  Sparkles,
  Award,
  Filter,
  Check,
} from "lucide-react";

const CATEGORIES = [
  { id: "all", label: "Усі теми" },
  { id: "python", label: "Python Core" },
  { id: "sql", label: "PostgreSQL & SQL" },
  { id: "web", label: "FastAPI & Web" },
  { id: "async", label: "AsyncIO & Архітектура" },
  { id: "system_design", label: "System Design" },
];

export default function InterviewsPage() {
  const [questions, setQuestions] = React.useState<InterviewQuestion[]>([]);
  const [selectedCategory, setSelectedCategory] = React.useState("all");
  const [search, setSearch] = React.useState("");
  const [revealedIds, setRevealedIds] = React.useState<Record<string, boolean>>({});
  const [practicedIds, setPracticedIds] = React.useState<Record<string, boolean>>({});
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    setIsLoading(true);
    api.getInterviewQuestions(selectedCategory === "all" ? undefined : selectedCategory)
      .then((data) => setQuestions(data || []))
      .catch(console.error)
      .finally(() => setIsLoading(false));
  }, [selectedCategory]);

  const toggleReveal = (id: string) => {
    setRevealedIds((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const handlePractice = async (id: string) => {
    try {
      await api.practiceInterviewQuestion(id);
      setPracticedIds((prev) => ({ ...prev, [id]: true }));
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
    <div className="space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-indigo-600 mb-1">
          <Brain className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-wider">Підготовка до співбесід</span>
        </div>
        <h1 className="text-3xl font-bold text-stone-900">Банк технічних запитань</h1>
        <p className="text-stone-600 text-sm sm:text-base mt-2 max-w-3xl leading-relaxed">
          Реальні запитання на позицію Junior Python Backend з інтерв'ю українських IT-компаній
          (DOU, Djinni, Genesis, MacPaw). Тренуйте самостійну відповідь перед відкриттям еталону.
        </p>
      </div>

      {/* Filter and Search Bar */}
      <div className="flex flex-col sm:flex-row gap-4 justify-between items-stretch sm:items-center">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all ${
                selectedCategory === cat.id
                  ? "bg-stone-900 text-white shadow-xs"
                  : "bg-white text-stone-600 border border-stone-200 hover:bg-stone-50"
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Search Input */}
        <div className="relative sm:w-72">
          <Search className="w-4 h-4 text-stone-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Пошук запитання..."
            className="w-full pl-9 pr-4 py-2 text-xs sm:text-sm rounded-xl border border-stone-200 bg-white focus:outline-hidden focus:ring-2 focus:ring-stone-400"
          />
        </div>
      </div>

      {/* Questions List */}
      {isLoading ? (
        <div className="space-y-4 animate-pulse">
          <div className="h-32 bg-stone-200 rounded-2xl"></div>
          <div className="h-32 bg-stone-200 rounded-2xl"></div>
          <div className="h-32 bg-stone-200 rounded-2xl"></div>
        </div>
      ) : filteredQuestions.length > 0 ? (
        <div className="space-y-4">
          {filteredQuestions.map((q) => {
            const isRevealed = !!revealedIds[q.id];
            const isPracticed = !!practicedIds[q.id];

            return (
              <Card key={q.id} className="p-6 transition-all hover:border-stone-300">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
                  <div className="flex items-center gap-2">
                    <Badge variant="neutral">
                      {CATEGORIES.find((c) => c.id === q.category)?.label || q.category}
                    </Badge>
                    <span className="text-xs font-medium text-stone-500 bg-stone-100 px-2 py-0.5 rounded">
                      Складність: {q.difficulty}/5
                    </span>
                    {isPracticed && (
                      <span className="inline-flex items-center text-xs font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                        <Check className="w-3 h-3 mr-1" /> Відпрацьовано
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/mentor?prompt=${encodeURIComponent(`Змоделюй для мене технічну співбесіду на тему: "${q.question}". Запитай мене, вислухай мою відповідь та дай розгорнутий фідбек.`)}`}
                    >
                      <Button variant="ghost" size="sm" className="text-indigo-600 hover:bg-indigo-50 h-8 px-2.5 text-xs">
                        <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-500" />
                        Мок-інтерв'ю з ІІ
                      </Button>
                    </Link>

                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handlePractice(q.id)}
                      disabled={isPracticed}
                      className="text-stone-600 hover:text-stone-900 h-8 px-2.5 text-xs"
                    >
                      <CheckCircle className="w-3.5 h-3.5 mr-1" />
                      {isPracticed ? "Зараховано" : "Позначити вивченим"}
                    </Button>
                  </div>
                </div>

                <h3 className="text-base sm:text-lg font-bold text-stone-900 mb-4 leading-snug">
                  {q.question}
                </h3>

                {/* Model Answer Reveal Toggle */}
                <div>
                  <Button
                    variant="secondary"
                    size="sm"
                    onClick={() => toggleReveal(q.id)}
                    className="text-xs font-medium"
                  >
                    {isRevealed ? (
                      <>
                        <EyeOff className="w-3.5 h-3.5 mr-1.5" /> Сховати еталонну відповідь
                      </>
                    ) : (
                      <>
                        <Eye className="w-3.5 h-3.5 mr-1.5" /> Показати еталонну відповідь
                      </>
                    )}
                  </Button>

                  {isRevealed && (
                    <div className="mt-4 p-5 bg-stone-50 rounded-xl border border-stone-200/80 text-stone-800 leading-relaxed text-sm animate-fadeIn">
                      <p className="font-bold text-stone-900 text-xs uppercase tracking-wider mb-2 text-indigo-900">
                        Еталонна відповідь для співбесіди:
                      </p>
                      <div className="prose prose-stone text-sm max-w-none">
                        <ReactMarkdown remarkPlugins={[remarkGfm]}>{q.model_answer}</ReactMarkdown>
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
