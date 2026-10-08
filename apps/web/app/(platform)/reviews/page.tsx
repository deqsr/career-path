"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { ReviewCard, ReviewStats } from "@/lib/types";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ActiveRecallCard } from "@/components/review/ActiveRecallCard";
import { SessionSummary } from "@/components/review/SessionSummary";
import {
  RotateCcw,
  Award,
  Layers,
  Sparkles,
  RefreshCw,
  Brain,
  HelpCircle,
  Code,
  UserCheck,
  CheckCircle2,
  Bug,
} from "lucide-react";

export default function ReviewsPage() {
  const [cards, setCards] = React.useState<ReviewCard[]>([]);
  const [stats, setStats] = React.useState<ReviewStats | null>(null);
  const [currentIndex, setCurrentIndex] = React.useState(0);
  const [isSubmitting, setIsSubmitting] = React.useState(false);
  const [isLoading, setIsLoading] = React.useState(true);
  const [isSyncing, setIsSyncing] = React.useState(false);

  // Session stats tracking
  const [completedCount, setCompletedCount] = React.useState(0);
  const [successCount, setSuccessCount] = React.useState(0);
  const [totalSessionXp, setTotalSessionXp] = React.useState(0);
  const [isSessionFinished, setIsSessionFinished] = React.useState(false);

  // Filters
  const [selectedKind, setSelectedKind] = React.useState<string>("all");

  const loadData = React.useCallback(async (kind: string = "all") => {
    setIsLoading(true);
    try {
      const [sessionData, statsData] = await Promise.all([
        api.getReviewSession(undefined, kind === "all" ? undefined : kind).catch(() => ({
          cards: [],
          total_due: 0,
          in_session_relearning: 0,
        })),
        api.getReviewStats().catch(() => null),
      ]);

      setCards(sessionData.cards || []);
      setCurrentIndex(0);
      setCompletedCount(0);
      setSuccessCount(0);
      setTotalSessionXp(0);
      setIsSessionFinished(false);

      if (statsData) setStats(statsData);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    loadData(selectedKind);
  }, [loadData, selectedKind]);

  const handleSync = async () => {
    setIsSyncing(true);
    try {
      await api.syncReviewCards();
      await loadData(selectedKind);
    } catch (err) {
      console.error("Помилка синхронізації карток:", err);
    } finally {
      setIsSyncing(false);
    }
  };

  const handleGrade = async (rating: number, durationSeconds: number) => {
    const activeCard = cards[currentIndex];
    if (!activeCard || isSubmitting) return;

    setIsSubmitting(true);
    try {
      const result = await api.submitReview(activeCard.id, rating, durationSeconds);
      setCompletedCount((prev) => prev + 1);

      if (rating >= 2) {
        setSuccessCount((prev) => prev + 1);
        if (result.xp_awarded) {
          setTotalSessionXp((prev) => prev + result.xp_awarded);
        }
      }

      // In-session relearning: if rating was Again (1) and relearn_in_session is true, cycle card
      if (rating === 1 && result.relearn_in_session) {
        setCards((prev) => [...prev, activeCard]);
      }

      if (currentIndex + 1 < cards.length) {
        setCurrentIndex((prev) => prev + 1);
      } else {
        setIsSessionFinished(true);
        // Refresh overall stats
        api.getReviewStats().then((s) => s && setStats(s)).catch(() => {});
      }
    } catch (err) {
      console.error("Помилка оцінювання картки:", err);
    } finally {
      setIsSubmitting(false);
    }
  };

  const activeCard = cards[currentIndex];
  const totalDeck = cards.length;
  const progressPercent =
    totalDeck > 0 ? (completedCount / Math.max(completedCount + 1, totalDeck)) * 100 : 100;
  const accuracy =
    completedCount > 0 ? Math.round((successCount / completedCount) * 100) : 100;

  if (isLoading) {
    return (
      <div className="max-w-4xl mx-auto space-y-6 animate-pulse p-4">
        <div className="h-8 w-64 bg-stone-200 rounded-lg"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="h-24 bg-stone-100 rounded-2xl border border-stone-200/80"></div>
          <div className="h-24 bg-stone-100 rounded-2xl border border-stone-200/80"></div>
          <div className="h-24 bg-stone-100 rounded-2xl border border-stone-200/80"></div>
        </div>
        <div className="h-96 bg-stone-100 rounded-3xl border border-stone-200/80"></div>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto space-y-8 pb-12">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider text-indigo-700 bg-indigo-50 border border-indigo-200/70 mb-2">
            <Brain className="w-3.5 h-3.5 text-indigo-600" />
            <span>Науковий Active Recall & Інтервальні повторення</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-stone-900 tracking-tight">
            Картки пам'яті та розбір матеріалу
          </h1>
          <p className="text-stone-600 text-sm mt-1 max-w-2xl leading-relaxed">
            Повторення за когнітивною ієрархією: спочатку фундаментальна теорія та ментальні моделі, потім квізи та співбесіда, а на завершення — практичні код-виклики та дебагінг.
          </p>
        </div>

        <button
          type="button"
          disabled={isSyncing}
          onClick={handleSync}
          className="self-start sm:self-auto px-4 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 hover:border-stone-300 text-xs font-semibold text-stone-700 flex items-center gap-2 transition-all shadow-2xs disabled:opacity-50 cursor-pointer"
        >
          <RefreshCw className={`w-3.5 h-3.5 text-indigo-600 ${isSyncing ? "animate-spin" : ""}`} />
          <span>{isSyncing ? "Синхронізація..." : "Синхронізувати з курсом"}</span>
        </button>
      </div>

      {/* Top Stats Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-5 rounded-2xl bg-white border border-stone-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center shrink-0 border border-amber-200/80">
            <RotateCcw className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              До повторення сьогодні
            </p>
            <p className="text-2xl font-black text-stone-900 mt-0.5">
              {stats?.due_today ?? cards.length}
            </p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0 border border-emerald-200/80">
            <Award className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Міцно засвоєно
            </p>
            <p className="text-2xl font-black text-stone-900 mt-0.5">{stats?.mastered ?? 0}</p>
          </div>
        </div>

        <div className="p-5 rounded-2xl bg-white border border-stone-200/80 shadow-xs flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-indigo-50 text-indigo-600 flex items-center justify-center shrink-0 border border-indigo-200/80">
            <Layers className="w-6 h-6" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
              Всього карток у базі
            </p>
            <p className="text-2xl font-black text-stone-900 mt-0.5">{stats?.total_cards ?? 0}</p>
          </div>
        </div>
      </div>

      {/* Filter Tabs by Card Kind */}
      <div className="flex flex-wrap items-center gap-2 p-1.5 rounded-2xl bg-stone-100/80 border border-stone-200/80">
        {[
          { id: "all", label: "Всі картки", icon: Layers },
          { id: "theory", label: "Теорія", icon: Brain },
          { id: "quiz", label: "Квізи", icon: HelpCircle },
          { id: "interview", label: "Співбесіда", icon: UserCheck },
          { id: "micro_task", label: "Практика & Дебаг", icon: Code },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = selectedKind === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedKind(tab.id)}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-medium transition-all cursor-pointer ${
                isActive
                  ? "bg-white text-stone-900 font-semibold shadow-xs border border-stone-200/80"
                  : "text-stone-600 hover:text-stone-900 hover:bg-stone-200/50"
              }`}
            >
              <Icon className={`w-3.5 h-3.5 ${isActive ? "text-indigo-600" : "text-stone-500"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Main Review Area */}
      {isSessionFinished ? (
        <SessionSummary
          cardsReviewed={completedCount}
          xpEarned={totalSessionXp}
          accuracyPercent={accuracy}
          onRestartSession={() => loadData(selectedKind)}
        />
      ) : activeCard ? (
        <div className="space-y-6">
          {/* Queue Progress Bar */}
          <div className="space-y-2">
            <div className="flex justify-between items-center text-xs font-medium text-stone-500">
              <span>
                Картка <strong className="text-stone-900">{currentIndex + 1}</strong> з{" "}
                <strong className="text-stone-900">{cards.length}</strong>
              </span>
              <span>
                Успішність: <strong className="text-emerald-600">{accuracy}%</strong>
              </span>
            </div>
            <ProgressBar progress={progressPercent} />
          </div>

          {/* Active Recall Card Component */}
          <ActiveRecallCard
            key={activeCard.id}
            card={activeCard}
            onGrade={handleGrade}
            isSubmitting={isSubmitting}
          />
        </div>
      ) : (
        /* Empty State: All cards done for today or no completed lessons yet */
        <div className="bg-white border border-stone-200/90 rounded-3xl p-8 sm:p-12 text-center max-w-xl mx-auto shadow-xs space-y-6">
          <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 border border-emerald-200/70 flex items-center justify-center text-emerald-600">
            <CheckCircle2 className="w-8 h-8" />
          </div>

          <div className="space-y-2">
            <h2 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
              Всі картки на сьогодні опрацьовано!
            </h2>
            <p className="text-sm text-stone-600 leading-relaxed">
              Ви пройшли всі заплановані повторення для завершених матеріалів. Картки генеруються за темами, які ви успішно завершили в курсі.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
            <button
              type="button"
              onClick={handleSync}
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-medium text-xs flex items-center justify-center gap-2 transition-all shadow-xs cursor-pointer"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Оновити картки з нових уроків</span>
            </button>

            <Link
              href="/current"
              className="w-full sm:w-auto px-5 py-2.5 rounded-xl border border-stone-200 bg-white hover:bg-stone-50 text-stone-700 font-medium text-xs flex items-center justify-center gap-2 transition-all shadow-2xs"
            >
              <span>Перейти до вивчення уроків</span>
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
