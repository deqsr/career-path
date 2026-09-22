"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { ReviewCard, ReviewStats } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { ProgressBar } from "@/components/ui/ProgressBar";
import {
  RotateCcw,
  CheckCircle2,
  Brain,
  Sparkles,
  ArrowRight,
  Eye,
  Layers,
  Award,
} from "lucide-react";

export default function ReviewsPage() {
  const [cards, setCards] = React.useState<ReviewCard[]>([]);
  const [stats, setStats] = React.useState<ReviewStats | null>(null);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [isRevealed, setIsRevealed] = React.useState(false);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [completedCount, setCompletedCount] = React.useState(0);

  const loadData = React.useCallback(() => {
    setIsLoading(true);
    Promise.all([
      api.getReviewCards().catch(() => []),
      api.getReviewStats().catch(() => null),
    ])
      .then(([cardsData, statsData]) => {
        setCards(cardsData || []);
        if (statsData) setStats(statsData);
      })
      .finally(() => setIsLoading(false));
  }, []);

  React.useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRate = async (quality: number) => {
    const activeCard = cards[currentIndex];
    if (!activeCard) return;

    setIsSubmitting(true);
    try {
      await api.submitReview(activeCard.id, quality);
      setCompletedCount((prev) => prev + 1);
      setIsRevealed(false);
      if (currentIndex + 1 < cards.length) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        // Refresh queue
        loadData();
      }
    } catch (err) {
      console.error("Помилка відправки повторення:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse p-6">
        <div className="h-8 w-64 bg-stone-200 rounded"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-28 bg-stone-200 rounded-2xl"></div>
          <div className="h-28 bg-stone-200 rounded-2xl"></div>
          <div className="h-28 bg-stone-200 rounded-2xl"></div>
        </div>
        <div className="h-72 bg-stone-200 rounded-2xl"></div>
      </div>
    );
  }

  const activeCard = cards[currentIndex];
  const totalDue = cards.length;
  const progressPercent = totalDue > 0 ? (completedCount / (completedCount + cards.length - currentIndex)) * 100 : 100;

  return (
    <div className="max-w-4xl mx-auto space-y-8">
      {/* Header */}
      <div>
        <div className="flex items-center gap-2 text-amber-600 mb-1">
          <RotateCcw className="w-5 h-5" />
          <span className="text-xs font-bold uppercase tracking-wider">Інтервальне повторення</span>
        </div>
        <h1 className="text-3xl font-bold text-stone-900">Картки пам'яті (SM-2)</h1>
        <p className="text-stone-600 text-sm sm:text-base mt-2 leading-relaxed">
          Науковий метод кривої Еббінгауза: система пропонує повторити концепції та завдання саме тоді,
          коли ви ризикуєте їх забути.
        </p>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <Card className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0">
            <RotateCcw className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">До повторення сьогодні</p>
            <p className="text-2xl font-bold text-stone-900 mt-0.5">{stats?.due_today ?? cards.length}</p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Міцно засвоєно</p>
            <p className="text-2xl font-bold text-stone-900 mt-0.5">{stats?.mastered ?? 0}</p>
          </div>
        </Card>

        <Card className="p-5 flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-stone-100 text-stone-600 flex items-center justify-center shrink-0">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-400">Всього карток в базі</p>
            <p className="text-2xl font-bold text-stone-900 mt-0.5">{stats?.total_cards ?? cards.length}</p>
          </div>
        </Card>
      </div>

      {/* Review Interactive Session */}
      {activeCard ? (
        <div className="space-y-6">
          {/* Progress */}
          <div className="space-y-2">
            <div className="flex justify-between text-xs font-medium text-stone-500">
              <span>
                Картка {currentIndex + 1} з {cards.length}
              </span>
              <span>Повторень раніше: {activeCard.repetitions}</span>
            </div>
            <ProgressBar progress={progressPercent} />
          </div>

          {/* Flashcard */}
          <Card className="p-8 sm:p-10 border-2 border-stone-200/80 shadow-md space-y-8 bg-white transition-all">
            <div className="flex items-center justify-between">
              <Badge variant={activeCard.source_type === "task" ? "success" : "info"}>
                {activeCard.source_type === "task" ? "Практичне завдання" : "Теоретична концепція"}
              </Badge>
              <span className="text-xs text-stone-400">
                Інтервал: {activeCard.interval_days} дн. (EF: {activeCard.ease_factor.toFixed(2)})
              </span>
            </div>

            {/* Prompt */}
            <div className="text-center py-6">
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900 leading-snug">
                {activeCard.prompt}
              </h2>
            </div>

            {/* Reveal Answer Section */}
            {!isRevealed ? (
              <div className="pt-6 border-t border-stone-100 text-center">
                <Button
                  onClick={() => setIsRevealed(true)}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white px-8 py-3 font-semibold shadow-xs"
                >
                  <Eye className="w-4 h-4 mr-2" />
                  Показати відповідь / опис
                </Button>
              </div>
            ) : (
              <div className="space-y-8 pt-6 border-t border-stone-100 animate-fadeIn">
                <div className="p-5 bg-stone-50 rounded-2xl border border-stone-200/80 text-stone-800 leading-relaxed text-sm sm:text-base">
                  <p className="font-semibold text-stone-900 mb-2">Зміст та ключові деталі:</p>
                  <p className="whitespace-pre-wrap">{activeCard.summary}</p>
                </div>

                {/* Rating Bar */}
                <div className="space-y-3">
                  <p className="text-center text-xs font-semibold uppercase tracking-wider text-stone-500">
                    Оцініть, наскільки легко ви згадали матеріал:
                  </p>
                  <div className="grid grid-cols-2 sm:grid-cols-6 gap-2">
                    {[
                      { q: 0, label: "0 — Забув", color: "bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200" },
                      { q: 1, label: "1 — Важко", color: "bg-rose-50 text-rose-700 hover:bg-rose-100 border-rose-200" },
                      { q: 2, label: "2 — Згадав", color: "bg-amber-50 text-amber-800 hover:bg-amber-100 border-amber-200" },
                      { q: 3, label: "3 — Нормально", color: "bg-amber-50 text-amber-800 hover:bg-amber-100 border-amber-200" },
                      { q: 4, label: "4 — Добре", color: "bg-emerald-50 text-emerald-800 hover:bg-emerald-100 border-emerald-200" },
                      { q: 5, label: "5 — Ідеально", color: "bg-emerald-600 text-white hover:bg-emerald-500 border-emerald-600" },
                    ].map((btn) => (
                      <button
                        key={btn.q}
                        type="button"
                        onClick={() => handleRate(btn.q)}
                        disabled={isSubmitting}
                        className={`p-3 rounded-xl border text-xs font-semibold transition-all text-center flex flex-col items-center justify-center ${btn.color}`}
                      >
                        <span>{btn.label}</span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </Card>
        </div>
      ) : (stats?.total_cards ?? 0) === 0 ? (
        /* Empty State 1: New user with no cards yet */
        <Card className="p-10 sm:p-12 text-center space-y-6 bg-gradient-to-b from-white to-stone-50/50 border-stone-200 shadow-xs rounded-2xl">
          <div className="w-16 h-16 rounded-2xl bg-amber-50 text-amber-600 border border-amber-200/60 flex items-center justify-center mx-auto shadow-2xs">
            <Layers className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto space-y-3">
            <h2 className="text-2xl font-bold text-stone-900 tracking-tight">Картки повторення ще не сформовано</h2>
            <p className="text-stone-600 text-sm leading-relaxed">
              Інтервальне повторення <strong>SuperMemo-2 (SM-2)</strong> активується автоматично, коли ви проходите уроки та розв'язуєте практичні завдання. 
              Система розраховує оптимальні інтервали (1 день → 6 днів → коефіцієнт легкості EF) для закріплення знань у довготривалій пам'яті.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/roadmap">
              <Button className="bg-indigo-600 hover:bg-indigo-700 text-white font-semibold shadow-xs">
                Почати навчання з першого модуля <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="secondary" className="bg-white border-stone-200 text-stone-700 hover:bg-stone-50">
                До дашборду
              </Button>
            </Link>
          </div>
        </Card>
      ) : (
        /* Empty State 2: All today's cards reviewed */
        <Card className="p-10 sm:p-12 text-center space-y-6 bg-gradient-to-b from-white to-emerald-50/30 border-emerald-200/80 shadow-xs rounded-2xl">
          <div className="w-16 h-16 rounded-2xl bg-emerald-50 text-emerald-600 border border-emerald-200/60 flex items-center justify-center mx-auto shadow-2xs">
            <CheckCircle2 className="w-8 h-8" />
          </div>
          <div className="max-w-md mx-auto space-y-2">
            <h2 className="text-2xl font-bold text-stone-900 tracking-tight">Всі повторення на сьогодні завершено!</h2>
            <p className="text-stone-600 text-sm leading-relaxed">
              Чудова робота! Ви опрацювали всі заплановані картки на сьогодні. Нова черга повторень сформується за алгоритмом SM-2 автоматично.
            </p>
          </div>
          <div className="flex flex-wrap justify-center gap-3 pt-2">
            <Link href="/roadmap">
              <Button className="bg-emerald-600 hover:bg-emerald-700 text-white font-semibold shadow-xs">
                Продовжити курс <ArrowRight className="w-4 h-4 ml-1.5" />
              </Button>
            </Link>
            <Link href="/dashboard">
              <Button variant="secondary" className="bg-white border-stone-200 text-stone-700 hover:bg-stone-50">
                До дашборду
              </Button>
            </Link>
          </div>
        </Card>
      )}
    </div>
  );
}
