"use client";

import * as React from "react";
import Link from "next/link";
import {
  GraduationCap,
  Sparkles,
  CheckCircle2,
  AlertTriangle,
  Flame,
  Zap,
  BookOpen,
  Brain,
  History,
  Target,
  ArrowRight,
  TrendingUp,
  FileText,
  Clock,
  RefreshCw,
  Lightbulb,
  Compass,
  MapPin,
  ShieldAlert,
} from "lucide-react";
import { api } from "@/lib/api";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Modal } from "@/components/ui/Modal";
import { MarkdownView } from "@/components/ui/MarkdownView";
import type {
  ProfileResponse,
  EvaluationDetail,
} from "@/lib/types";

export default function ProfilePage() {
  const [profile, setProfile] = React.useState<ProfileResponse | null>(null);
  const [selectedEvaluation, setSelectedEvaluation] = React.useState<EvaluationDetail | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);
  const [activeTab, setActiveTab] = React.useState<
    "overview" | "roadmap_stages" | "competencies" | "insights" | "theory" | "action_plan" | "report"
  >("overview");

  // AI Generation modal
  const [isAiModalOpen, setIsAiModalOpen] = React.useState(false);
  const [focusNotes, setFocusNotes] = React.useState("");
  const [isGenerating, setIsGenerating] = React.useState(false);

  const fetchProfile = React.useCallback(async () => {
    setIsLoading(true);
    try {
      const data = await api.getProfile();
      setProfile(data);
      if (data.latest_evaluation) {
        setSelectedEvaluation(data.latest_evaluation);
      }
    } catch (err) {
      console.error("Failed to load profile:", err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchProfile();
  }, [fetchProfile]);

  const handleSelectHistoryItem = async (evalId: string) => {
    if (selectedEvaluation?.id === evalId) return;
    try {
      setIsLoading(true);
      const detail = await api.getEvaluation(evalId);
      setSelectedEvaluation(detail);
    } catch (err) {
      console.error("Failed to fetch evaluation:", err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleGenerateAiReport = async () => {
    setIsGenerating(true);
    try {
      const newEval = await api.generateEvaluation({
        focus_notes: focusNotes.trim() || undefined,
        evaluator_name: "AI Mentor & Senior Tech Lead",
      });
      setIsAiModalOpen(false);
      setFocusNotes("");
      await fetchProfile();
      setSelectedEvaluation(newEval);
    } catch (err) {
      console.error("Failed to generate AI evaluation:", err);
    } finally {
      setIsGenerating(false);
    }
  };

  if (isLoading && !profile) {
    return (
      <div className="space-y-6 animate-pulse p-6">
        <div className="h-52 bg-stone-200 rounded-3xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-36 bg-stone-200 rounded-2xl" />
          <div className="h-36 bg-stone-200 rounded-2xl" />
          <div className="h-36 bg-stone-200 rounded-2xl" />
        </div>
        <div className="h-96 bg-stone-200 rounded-3xl" />
      </div>
    );
  }

  if (!profile) {
    return (
      <div className="p-12 text-center">
        <p className="text-base text-stone-600 mb-4">Не вдалося завантажити профіль учня.</p>
        <Button onClick={fetchProfile} size="lg">Спробувати знову</Button>
      </div>
    );
  }

  const ev = selectedEvaluation || profile.latest_evaluation;

  const getBarColor = (score: number) => {
    if (score >= 6.5) return "bg-emerald-500";
    if (score >= 5.0) return "bg-amber-500";
    return "bg-rose-500";
  };

  const getStatusBadge = (status: string, score: number) => {
    if (score >= 6.5) {
      return (
        <span className="text-xs font-bold px-3 py-1 rounded-full bg-emerald-100 text-emerald-900 border border-emerald-300">
          🟢 Впевнено ({score}/10)
        </span>
      );
    }
    if (score >= 5.0) {
      return (
        <span className="text-xs font-bold px-3 py-1 rounded-full bg-amber-100 text-amber-950 border border-amber-300">
          🟡 Середній ({score}/10)
        </span>
      );
    }
    return (
      <span className="text-xs font-bold px-3 py-1 rounded-full bg-rose-100 text-rose-950 border border-rose-300">
        🔴 Зона росту ({score}/10)
      </span>
    );
  };

  return (
    <div className="space-y-8 pb-16 max-w-7xl mx-auto">
      {/* Hero Header Card */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-indigo-950 via-slate-900 to-stone-950 text-white p-7 sm:p-9 shadow-xl border border-indigo-800/40">
        <div className="absolute right-0 top-0 w-96 h-96 bg-gradient-to-bl from-amber-500/15 via-indigo-500/10 to-transparent rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          {/* User info & Level */}
          <div className="flex items-start sm:items-center gap-5">
            <div className="w-18 h-18 sm:w-22 sm:h-22 rounded-2xl bg-gradient-to-tr from-amber-400 via-indigo-500 to-emerald-400 p-1 shadow-lg shrink-0">
              <div className="w-full h-full bg-indigo-950 rounded-xl flex items-center justify-center text-white">
                <GraduationCap className="w-10 h-10 text-amber-400" />
              </div>
            </div>

            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-2.5">
                <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white">
                  {profile.email.split("@")[0]}
                </h1>
                <span className="text-sm text-indigo-300 font-mono">({profile.email})</span>
              </div>
              <div className="flex items-center gap-2 text-sm sm:text-base text-indigo-200 font-medium">
                <Compass className="w-4 h-4 text-amber-400" />
                <span>Студент кар&apos;єрного треку: Python Backend Developer</span>
              </div>
              <div className="flex flex-wrap items-center gap-2.5 pt-1.5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-amber-400/20 text-amber-300 border border-amber-400/30 text-xs sm:text-sm font-bold">
                  <Flame className="w-4 h-4 fill-amber-400 text-amber-400" /> Рівень {profile.level}
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-indigo-500/20 text-indigo-200 border border-indigo-400/30 text-xs sm:text-sm font-semibold">
                  <Zap className="w-4 h-4 text-amber-400 fill-amber-400" /> {profile.xp} XP
                </span>
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-400/30 text-xs sm:text-sm font-semibold">
                  <CheckCircle2 className="w-4 h-4" /> {profile.stats.completed_tasks_count} задач розв&apos;язано
                </span>
              </div>
            </div>
          </div>

          {/* AI Re-evaluation Action */}
          <div className="flex flex-wrap items-center gap-3 lg:self-center">
            <Button
              onClick={() => setIsAiModalOpen(true)}
              size="lg"
              className="bg-gradient-to-r from-amber-400 to-amber-500 hover:from-amber-300 hover:to-amber-400 text-stone-950 font-extrabold text-sm sm:text-base shadow-lg border border-amber-300/80 px-5 py-2.5 cursor-pointer"
            >
              <Sparkles className="w-4 h-4 mr-2 fill-stone-950" />
              <span>Оновити аналітику через AI</span>
            </Button>
          </div>
        </div>

        {/* Quick Progress Strip */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-7 pt-6 border-t border-indigo-800/40 text-sm">
          <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
            <span className="text-indigo-300 block text-xs font-medium uppercase tracking-wider mb-1">
              Практичні завдання
            </span>
            <span className="text-xl sm:text-2xl font-black text-white">
              {profile.stats.completed_tasks_count}
              <span className="text-xs text-indigo-300 font-normal"> / {profile.stats.total_tasks_count}</span>
            </span>
          </div>
          <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
            <span className="text-indigo-300 block text-xs font-medium uppercase tracking-wider mb-1">
              Теорія уроків
            </span>
            <span className="text-xl sm:text-2xl font-black text-white">
              {profile.stats.completed_lessons_count}
              <span className="text-xs text-indigo-300 font-normal"> / {profile.stats.total_lessons_count}</span>
            </span>
          </div>
          <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
            <span className="text-indigo-300 block text-xs font-medium uppercase tracking-wider mb-1">
              Поточний етап
            </span>
            <span className="text-base sm:text-lg font-bold text-amber-300">
              Модуль 1 із 10
            </span>
          </div>
          <div className="bg-white/5 p-4 rounded-2xl border border-white/10">
            <span className="text-indigo-300 block text-xs font-medium uppercase tracking-wider mb-1">
              Оцінка бази Модуля 1
            </span>
            <span className="text-xl sm:text-2xl font-black text-amber-400">
              {ev?.overall_score || 5.0} / 10
            </span>
          </div>
        </div>
      </div>

      {/* History Selector Bar */}
      {profile.evaluations_history && profile.evaluations_history.length > 0 && (
        <div className="bg-white rounded-2xl border border-stone-200/90 p-4 sm:p-5 shadow-2xs flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <History className="w-5 h-5 text-indigo-600" />
            <span className="text-sm font-bold uppercase tracking-wider text-stone-700">
              Зрізи оцінювання в часі:
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {profile.evaluations_history.map((h, idx) => {
              const isSelected = ev?.id === h.id;
              const formattedDate = new Date(h.created_at).toLocaleDateString("uk-UA", {
                day: "2-digit",
                month: "short",
                year: "numeric",
              });

              return (
                <button
                  key={h.id}
                  type="button"
                  onClick={() => handleSelectHistoryItem(h.id)}
                  className={`text-xs sm:text-sm px-3.5 py-2 rounded-xl border transition-all flex items-center gap-2.5 cursor-pointer ${
                    isSelected
                      ? "bg-indigo-50 border-indigo-300 text-indigo-950 font-bold shadow-xs"
                      : "bg-stone-50 border-stone-200 text-stone-600 hover:bg-stone-100"
                  }`}
                >
                  <span
                    className={`w-2.5 h-2.5 rounded-full ${
                      isSelected ? "bg-indigo-600" : "bg-stone-300"
                    }`}
                  />
                  <span>{idx === 0 ? "Останній звіт" : `Звіт #${profile.evaluations_history.length - idx}`}</span>
                  <span className="text-xs text-stone-400">({formattedDate})</span>
                  <span className="text-xs font-bold text-amber-800 bg-amber-100 px-2 py-0.5 rounded">
                    {h.overall_score}/10
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Realistic Career Context Alert (Addressing User Feedback) */}
      <div className="p-5 sm:p-6 rounded-2xl bg-amber-50/90 border border-amber-300/90 shadow-2xs space-y-3">
        <div className="flex items-start gap-3">
          <ShieldAlert className="w-6 h-6 text-amber-700 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-amber-950">
              Важливе роз&apos;яснення щодо кар&apos;єрної шкали:
            </h3>
            <p className="text-sm sm:text-base text-stone-800 leading-relaxed">
              Оцінка <strong>5.0 / 10</strong> стосується <strong>виключно базових тем Модуля 1</strong> (перші 6 уроків: змінні, рядки, розгалуження, цикли, списки, кортежі), а <strong>НЕ загальної готовності до комерційного стажування</strong>.
            </p>
            <p className="text-xs sm:text-sm text-stone-700 leading-relaxed pt-1">
              Учень наразі освоює лише <strong>перший модуль із десяти</strong> кар&apos;єрної програми. Для реального отримання оферу <strong>Python Intern</strong> потрібен повний стек: функції, ООП, бази даних PostgreSQL, REST API на FastAPI, тестування pytest, Docker та комерційний портфоліо-проєкт. Оцінка 5.0/10 показує, що учень пройшов близько половини першого стартового модуля.
            </p>
          </div>
        </div>
      </div>

      {/* Main Diagnostic Card */}
      {ev && (
        <Card className="p-6 sm:p-8 space-y-7 bg-white border-stone-200/90 shadow-sm">
          {/* Header of the Evaluation */}
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-5 pb-6 border-b border-stone-200">
            <div className="space-y-1.5">
              <div className="flex flex-wrap items-center gap-3">
                <span className="text-xs sm:text-sm font-bold uppercase tracking-wider text-indigo-800 bg-indigo-50 px-3 py-1 rounded-full border border-indigo-200">
                  {ev.evaluator_name}
                </span>
                <span className="text-xs sm:text-sm text-stone-500 flex items-center gap-1.5">
                  <Clock className="w-4 h-4 text-stone-400" />
                  {new Date(ev.created_at).toLocaleDateString("uk-UA", {
                    day: "numeric",
                    month: "long",
                    year: "numeric",
                  })}
                </span>
              </div>
              <h2 className="text-xl sm:text-2xl font-bold text-stone-900">
                {ev.version_title}
              </h2>
            </div>

            {/* Score Pill */}
            <div className="flex items-center gap-4 bg-stone-50 p-3 sm:p-4 rounded-2xl border border-stone-200">
              <div className="text-right">
                <span className="text-xs uppercase tracking-wider font-bold text-stone-500 block">
                  Оцінка Модуля 1
                </span>
                <span className="text-sm sm:text-base font-extrabold text-indigo-950">
                  {ev.current_level_label}
                </span>
              </div>
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-amber-500 to-amber-400 flex items-center justify-center text-stone-950 font-black text-2xl shadow-md shrink-0">
                {ev.overall_score}
              </div>
            </div>
          </div>

          {/* Executive Summary Quote */}
          <div className="p-5 sm:p-6 rounded-2xl bg-stone-50 border border-stone-200/90 text-stone-800 space-y-2.5">
            <div className="flex items-center gap-2 text-xs sm:text-sm font-bold uppercase tracking-wider text-amber-900">
              <Target className="w-4 h-4 text-amber-600" />
              <span>Вердикт Tech Lead щодо поточного стану учня</span>
            </div>
            <p className="text-sm sm:text-base leading-relaxed text-stone-800 italic">
              «{ev.summary}»
            </p>
          </div>

          {/* 4 Core Pillars */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 bg-emerald-50/40 rounded-2xl border border-emerald-200 shadow-2xs space-y-1">
              <span className="text-xs font-semibold text-emerald-800 block">1. Базовий синтаксис</span>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xl font-bold text-emerald-900">6.5 / 10</span>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">🟢 Впевнено</span>
              </div>
              <p className="text-xs text-stone-600 pt-1 leading-normal">
                Цикли, розгалуження, зрізи, list comprehensions, tuple unpacking.
              </p>
            </div>

            <div className="p-4 bg-emerald-50/40 rounded-2xl border border-emerald-200 shadow-2xs space-y-1">
              <span className="text-xs font-semibold text-emerald-800 block">2. Дослідницький стиль</span>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xl font-bold text-emerald-900">7.0 / 10</span>
                <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-0.5 rounded-full">🟢 Суперсила</span>
              </div>
              <p className="text-xs text-stone-600 pt-1 leading-normal">
                Перевірка невідомого через гіпотези та експерименти в коді.
              </p>
            </div>

            <div className="p-4 bg-amber-50/40 rounded-2xl border border-amber-200 shadow-2xs space-y-1">
              <span className="text-xs font-semibold text-amber-900 block">3. Алгоритмічне мислення</span>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xl font-bold text-amber-900">4.5 / 10</span>
                <span className="text-xs font-bold text-amber-900 bg-amber-100 px-2.5 py-0.5 rounded-full">🟡 У процесі</span>
              </div>
              <p className="text-xs text-stone-600 pt-1 leading-normal">
                Знає цеглинки, але важко зібрати їх у нешаблонну модель розв&apos;язку.
              </p>
            </div>

            <div className="p-4 bg-rose-50/40 rounded-2xl border border-rose-200 shadow-2xs space-y-1">
              <span className="text-xs font-semibold text-rose-900 block">4. Декомпозиція ТЗ</span>
              <div className="flex items-center justify-between mt-1">
                <span className="text-xl font-bold text-rose-900">4.0 / 10</span>
                <span className="text-xs font-bold text-rose-900 bg-rose-100 px-2.5 py-0.5 rounded-full">🔴 Вузьке місце</span>
              </div>
              <p className="text-xs text-stone-600 pt-1 leading-normal">
                Намагається писати код до того, як розписав вхідні дані та кроки.
              </p>
            </div>
          </div>
        </Card>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2.5 border-b border-stone-200 pb-3">
        {[
          { id: "overview", label: "📊 Огляд та аналітика", icon: TrendingUp },
          { id: "roadmap_stages", label: "🗺 Шлях до Intern (5 етапів)", icon: Compass },
          { id: "competencies", label: "🎯 12 Компетенцій", icon: Target },
          { id: "insights", label: "💪 Сильні сторони та Блокери", icon: Lightbulb },
          { id: "theory", label: "📚 Опанована теорія", icon: BookOpen },
          { id: "action_plan", label: "🚀 План дій", icon: Target },
          { id: "report", label: "📄 Повний звіт ментора", icon: FileText },
        ].map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2.5 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer ${
                isActive
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white text-stone-700 hover:bg-stone-100 hover:text-stone-900 border border-stone-200"
              }`}
            >
              <tab.icon className={`w-4 h-4 ${isActive ? "text-white" : "text-stone-500"}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: OVERVIEW */}
      {activeTab === "overview" && ev && (
        <div className="space-y-8 animate-in fade-in duration-200">
          {/* Two-column core breakdown: Superpowers vs Bottlenecks */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Strengths */}
            <Card className="p-6 sm:p-7 space-y-5 border-emerald-200 bg-gradient-to-br from-emerald-50/20 to-white">
              <div className="flex items-center justify-between pb-2 border-b border-emerald-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-emerald-100 text-emerald-800 flex items-center justify-center font-bold">
                    <CheckCircle2 className="w-6 h-6 text-emerald-600" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-emerald-950">
                      Ключові суперсили студента
                    </h3>
                    <p className="text-xs text-stone-500">Фундамент, на який можна надійно спиратися</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {ev.strengths.slice(0, 3).map((st, idx) => (
                  <div key={idx} className="p-4 bg-white rounded-xl border border-emerald-100 shadow-2xs space-y-2">
                    <h4 className="text-sm font-bold text-emerald-950 flex items-center gap-2">
                      <span className="w-2 h-2 rounded-full bg-emerald-500" />
                      {st.title}
                    </h4>
                    <p className="text-sm text-stone-700 leading-relaxed">{st.desc}</p>
                    {st.evidence && (
                      <div className="pt-1.5 text-xs text-indigo-800 bg-indigo-50/70 p-2.5 rounded-lg border border-indigo-100 font-mono">
                        💡 <strong>Доказ із практики:</strong> {st.evidence}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>

            {/* Top Bottlenecks */}
            <Card className="p-6 sm:p-7 space-y-5 border-rose-200 bg-gradient-to-br from-rose-50/20 to-white">
              <div className="flex items-center justify-between pb-2 border-b border-rose-100">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-rose-100 text-rose-800 flex items-center justify-center font-bold">
                    <AlertTriangle className="w-6 h-6 text-rose-600" />
                  </div>
                  <div>
                    <h3 className="text-base sm:text-lg font-bold text-rose-950">
                      Вузькі місця (Bottlenecks)
                    </h3>
                    <p className="text-xs text-stone-500">Що зараз стримує перехід на рівень 6.5+</p>
                  </div>
                </div>
              </div>

              <div className="space-y-4">
                {ev.bottlenecks.slice(0, 3).map((bn, idx) => (
                  <div key={idx} className="p-4 bg-white rounded-xl border border-rose-100 shadow-2xs space-y-2">
                    <div className="flex items-center justify-between">
                      <h4 className="text-sm font-bold text-rose-950 flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-rose-500" />
                        {bn.title}
                      </h4>
                      <span className="text-xs font-bold uppercase tracking-wider px-2 py-0.5 rounded bg-rose-50 text-rose-800 border border-rose-200">
                        {bn.severity === "high" ? "Критичний блокер" : "Важливо"}
                      </span>
                    </div>
                    <p className="text-sm text-stone-700 leading-relaxed">{bn.desc}</p>
                    {bn.remedy && (
                      <div className="pt-1.5 text-xs text-emerald-900 bg-emerald-50/80 p-2.5 rounded-lg border border-emerald-200 font-medium">
                        🛠 <strong>Рішення:</strong> {bn.remedy}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Card>
          </div>

          {/* Callout to Capstone Thinking Tasks */}
          <div className="bg-gradient-to-r from-indigo-950 via-slate-900 to-indigo-900 rounded-3xl p-6 sm:p-8 text-white flex flex-col sm:flex-row sm:items-center sm:justify-between gap-6 shadow-md border border-indigo-800/50">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 rounded-2xl bg-amber-400 text-stone-950 flex items-center justify-center font-bold shrink-0">
                <Brain className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h4 className="text-base sm:text-lg font-bold text-white">
                  Головний тренажер декомпозиції: «Закріплення перших навичок»
                </h4>
                <p className="text-sm text-indigo-200/90 leading-relaxed">
                  15 бізнес-задач спеціально створені для тренування самостійного алгоритмічного мислення перед кодуванням.
                </p>
              </div>
            </div>

            <Link href="/current">
              <Button size="lg" className="bg-amber-400 hover:bg-amber-300 text-stone-950 font-extrabold text-sm sm:text-base shadow-md px-6 py-3 shrink-0">
                <span>Перейти до завдань</span>
                <ArrowRight className="w-4 h-4 ml-2" />
              </Button>
            </Link>
          </div>
        </div>
      )}

      {/* TAB 2: ROADMAP TO INTERN (5 Stages) */}
      {activeTab === "roadmap_stages" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5 pb-4 border-b border-stone-200">
              <h3 className="text-lg sm:text-xl font-bold text-stone-900 flex items-center gap-2">
                <Compass className="w-5 h-5 text-indigo-600" />
                <span>Кар&apos;єрний маршрут до оферу Python Intern (Де зараз учень?)</span>
              </h3>
              <p className="text-sm text-stone-600 leading-relaxed">
                Повна карта професійних вимог ринку праці та поточна позиція студента на треку:
              </p>
            </div>

            <div className="space-y-4">
              {/* Stage 1 */}
              <div className="p-5 rounded-2xl border-2 border-indigo-400 bg-indigo-50/40 relative">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-indigo-600 text-white font-black flex items-center justify-center text-sm">
                      1
                    </span>
                    <h4 className="text-base sm:text-lg font-bold text-indigo-950">
                      Етап 1: Базовий процедурний Python (Модуль 1 із 10)
                    </h4>
                  </div>
                  <span className="text-xs font-black uppercase tracking-wider px-3 py-1 rounded-full bg-indigo-600 text-white shadow-xs">
                    Студент зараз тут (~50% етапу)
                  </span>
                </div>
                <p className="text-sm text-stone-700 leading-relaxed">
                  Змінні, типи даних, рядки, зрізи, булева логіка, розгалуження if/elif/else, цикли for/while, списки та кортежі. Поточна оцінка: <strong>5.0 / 10</strong>.
                </p>
              </div>

              {/* Stage 2 */}
              <div className="p-5 rounded-2xl border border-stone-200 bg-stone-50/60 opacity-90">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-stone-300 text-stone-700 font-bold flex items-center justify-center text-sm">
                      2
                    </span>
                    <h4 className="text-base sm:text-lg font-bold text-stone-900">
                      Етап 2: Проектування коду та ООП (Модулі 1–3)
                    </h4>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-200 text-stone-700">
                    Наступний етап
                  </span>
                </div>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Словники (dict), множини (set), проектування функцій (def), замикання, декоратори, класи та об&apos;єктно-орієнтоване програмування (інкапсуляція, наслідування, магічні методи), обробка винятків (try/except), стандарти чистого коду (PEP 8) та типізація (typing).
                </p>
              </div>

              {/* Stage 3 */}
              <div className="p-5 rounded-2xl border border-stone-200 bg-stone-50/60 opacity-80">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-stone-300 text-stone-700 font-bold flex items-center justify-center text-sm">
                      3
                    </span>
                    <h4 className="text-base sm:text-lg font-bold text-stone-900">
                      Етап 3: Робота з даними та SQL (Модуль 4)
                    </h4>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-200 text-stone-700">
                    Обов&apos;язково для Intern
                  </span>
                </div>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Реляційні бази даних, PostgreSQL, синтаксис SQL (CRUD, JOIN, групування, індекси), зв&apos;язування з Python через SQLAlchemy ORM та міграції бази через Alembic.
                </p>
              </div>

              {/* Stage 4 */}
              <div className="p-5 rounded-2xl border border-stone-200 bg-stone-50/60 opacity-75">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-stone-300 text-stone-700 font-bold flex items-center justify-center text-sm">
                      4
                    </span>
                    <h4 className="text-base sm:text-lg font-bold text-stone-900">
                      Етап 4: Серверні веб-сервіси (FastAPI) та Тестування (Модулі 5–6)
                    </h4>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-stone-200 text-stone-700">
                    Обов&apos;язково для Intern
                  </span>
                </div>
                <p className="text-sm text-stone-600 leading-relaxed">
                  HTTP протокол, створення REST API на FastAPI, валідація даних Pydantic, авторизація JWT, автоматизоване тестування pytest, асинхронність (async/await) та черги повідомлень.
                </p>
              </div>

              {/* Stage 5 */}
              <div className="p-5 rounded-2xl border border-stone-200 bg-stone-50/60 opacity-70">
                <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
                  <div className="flex items-center gap-2.5">
                    <span className="w-8 h-8 rounded-xl bg-stone-300 text-stone-700 font-bold flex items-center justify-center text-sm">
                      5
                    </span>
                    <h4 className="text-base sm:text-lg font-bold text-stone-900">
                      Етап 5: DevOps (Docker) та Портфоліо-проєкт (Модулі 7–10)
                    </h4>
                  </div>
                  <span className="text-xs font-semibold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800">
                    Фінал підготовки до оферу
                  </span>
                </div>
                <p className="text-sm text-stone-600 leading-relaxed">
                  Контейнеризація в Docker, налаштування CI/CD на GitHub Actions, фінальний дипломний бекенд-проєкт у портфоліо та симуляції технічних інтерв&apos;ю.
                </p>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 3: 12 COMPETENCIES */}
      {activeTab === "competencies" && ev && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {ev.radar_competencies.map((comp, idx) => (
              <Card key={idx} className="p-5 sm:p-6 space-y-3.5 border-stone-200 shadow-2xs hover:border-indigo-300 transition-colors">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-bold text-stone-400 font-mono block">
                      Навичка #{idx + 1}
                    </span>
                    <h4 className="text-base font-bold text-stone-900 mt-0.5">
                      {comp.skill}
                    </h4>
                  </div>
                  {getStatusBadge(comp.status, comp.score)}
                </div>

                {/* Progress bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs sm:text-sm text-stone-600 font-mono">
                    <span>Оцінка: <strong>{comp.score}</strong> / {comp.max_score}</span>
                    <span className="font-bold text-stone-800">{Math.round((comp.score / comp.max_score) * 100)}%</span>
                  </div>
                  <div className="w-full bg-stone-100 h-2.5 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-500 ${getBarColor(comp.score)}`}
                      style={{ width: `${(comp.score / comp.max_score) * 100}%` }}
                    />
                  </div>
                </div>

                <p className="text-xs sm:text-sm text-stone-700 leading-relaxed bg-stone-50 p-3 rounded-xl border border-stone-200/80">
                  {comp.details}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 4: INSIGHTS (Strengths & Bottlenecks) */}
      {activeTab === "insights" && ev && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 animate-in fade-in duration-200">
          {/* Strengths */}
          <div className="space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-stone-200">
              <CheckCircle2 className="w-6 h-6 text-emerald-600" />
              <h3 className="text-lg font-bold text-stone-900">
                Сильні сторони (4 суперсили)
              </h3>
            </div>

            <div className="space-y-4">
              {ev.strengths.map((st, idx) => (
                <Card key={idx} className="p-5 sm:p-6 space-y-2.5 border-emerald-200 bg-white shadow-2xs">
                  <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-emerald-950">
                    <span className="w-7 h-7 rounded-lg bg-emerald-100 text-emerald-800 flex items-center justify-center text-xs font-bold">
                      {idx + 1}
                    </span>
                    <span>{st.title}</span>
                  </div>
                  <p className="text-sm text-stone-700 leading-relaxed">{st.desc}</p>
                  {st.evidence && (
                    <div className="text-xs sm:text-sm text-indigo-900 bg-indigo-50/70 p-3 rounded-xl border border-indigo-200 font-mono leading-relaxed">
                      <strong>Доказ із коду учня:</strong> {st.evidence}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </div>

          {/* Bottlenecks */}
          <div className="space-y-5">
            <div className="flex items-center gap-3 pb-3 border-b border-stone-200">
              <AlertTriangle className="w-6 h-6 text-rose-600" />
              <h3 className="text-lg font-bold text-stone-900">
                Вузькі місця та Зони росту
              </h3>
            </div>

            <div className="space-y-4">
              {ev.bottlenecks.map((bn, idx) => (
                <Card key={idx} className="p-5 sm:p-6 space-y-2.5 border-rose-200 bg-white shadow-2xs">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5 text-sm sm:text-base font-bold text-rose-950">
                      <span className="w-7 h-7 rounded-lg bg-rose-100 text-rose-800 flex items-center justify-center text-xs font-bold">
                        {idx + 1}
                      </span>
                      <span>{bn.title}</span>
                    </div>
                    <span className="text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded bg-rose-50 text-rose-900 border border-rose-200">
                      {bn.severity === "high" ? "Критично" : "Середній вплив"}
                    </span>
                  </div>
                  <p className="text-sm text-stone-700 leading-relaxed">{bn.desc}</p>
                  {bn.remedy && (
                    <div className="text-xs sm:text-sm text-emerald-950 bg-emerald-50/90 p-3 rounded-xl border border-emerald-200 leading-relaxed">
                      <strong>Як виправити:</strong> {bn.remedy}
                    </div>
                  )}
                </Card>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: THEORY */}
      {activeTab === "theory" && ev && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <Card className="p-6 sm:p-8 space-y-6">
            <div className="space-y-1.5 pb-3 border-b border-stone-200">
              <div className="flex items-center gap-2.5">
                <BookOpen className="w-6 h-6 text-indigo-600" />
                <h3 className="text-lg sm:text-xl font-bold text-stone-900">
                  Опанований теоретичний фундамент (Python Core)
                </h3>
              </div>
              <p className="text-sm text-stone-600 leading-relaxed">
                Студент успішно завершив вивчення перших 6 уроків курсу та склав практичні завдання до них:
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 pt-1">
              {ev.theory_mastery?.completed_topics?.map((t, idx) => (
                <div
                  key={idx}
                  className="p-4 rounded-xl border border-emerald-200 bg-emerald-50/40 flex items-start justify-between gap-3 text-sm"
                >
                  <div className="flex items-start gap-3">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 mt-0.5 shrink-0" />
                    <span className="font-bold text-stone-800 leading-relaxed">{t.topic}</span>
                  </div>
                  <span className="text-xs font-bold text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full shrink-0">
                    {t.grade}
                  </span>
                </div>
              ))}
            </div>

            {/* Next Theoretical Milestones */}
            <div className="mt-5 p-5 rounded-2xl bg-indigo-50/80 border border-indigo-200 space-y-2">
              <span className="text-xs font-extrabold uppercase tracking-wider text-indigo-900 flex items-center gap-2">
                <ArrowRight className="w-4 h-4 text-indigo-600" />
                Наступний теоретичний рубіж
              </span>
              <p className="text-sm text-stone-800 leading-relaxed">
                {ev.theory_mastery?.next_theoretical_step || "Урок 7: Словники (dict), Урок 8: Множини (set), Урок 9: Проектування функцій (def) та обробка винятків (try/except)."}
              </p>
            </div>
          </Card>
        </div>
      )}

      {/* TAB 6: ACTION PLAN */}
      {activeTab === "action_plan" && ev && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="bg-gradient-to-r from-amber-500/15 via-amber-500/5 to-transparent p-5 rounded-2xl border border-amber-300 mb-2">
            <h3 className="text-sm font-bold uppercase tracking-wider text-amber-950">
              Покроковий план розвитку в межах Модуля 1
            </h3>
            <p className="text-sm text-stone-700 mt-1 leading-relaxed">
              Алгоритм дій для подолання блокерів та виходу на автономне розв&apos;язання задач перед переходом до наступних модулів.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {ev.action_plan?.map((step) => (
              <Card key={step.step} className="p-6 space-y-3 border-stone-200 shadow-2xs relative overflow-hidden">
                <div className="absolute right-4 top-3 text-4xl font-black text-stone-100 select-none pointer-events-none">
                  0{step.step}
                </div>
                <div className="flex items-center gap-3">
                  <span className="w-8 h-8 rounded-xl bg-amber-500 text-stone-950 font-black flex items-center justify-center text-sm shrink-0">
                    {step.step}
                  </span>
                  <h4 className="text-base font-bold text-stone-900">{step.title}</h4>
                </div>
                <p className="text-sm text-stone-700 leading-relaxed pt-1">
                  {step.desc}
                </p>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* TAB 7: FULL REPORT */}
      {activeTab === "report" && ev && (
        <Card className="p-7 sm:p-9 space-y-6 animate-in fade-in duration-200">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-stone-200">
            <div>
              <h3 className="text-lg sm:text-xl font-bold text-stone-900">
                Повний розгорнутий звіт Tech Lead
              </h3>
              <p className="text-sm text-stone-500">
                Оригінальний інженерний аналіз результатів розв&apos;язання практичних задач
              </p>
            </div>
            <span className="text-xs font-mono text-stone-500 bg-stone-100 px-3 py-1 rounded-lg">
              Версія: {ev.version_title}
            </span>
          </div>

          <div className="prose prose-stone max-w-none text-sm sm:text-base leading-relaxed">
            <MarkdownView content={ev.full_report_markdown} />
          </div>
        </Card>
      )}

      {/* AI Evaluation Generation Modal */}
      <Modal
        isOpen={isAiModalOpen}
        onClose={() => setIsAiModalOpen(false)}
        title="Оновлення аналітики через AI Mentor"
      >
        <div className="p-6 sm:p-7 space-y-5">
          <div className="flex items-start gap-3.5 p-4 bg-indigo-50/80 rounded-2xl border border-indigo-200 text-sm text-indigo-950">
            <Sparkles className="w-5 h-5 text-amber-500 shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              AI проаналізує актуальний прогрес студента (виконані вправи, історію запусків коду, успішність уроків) та сформує новий зріз оцінювання, який збережеться в історії звітів.
            </p>
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold uppercase tracking-wider text-stone-700 block">
              Додаткові спостереження куратора (опціонально)
            </label>
            <textarea
              value={focusNotes}
              onChange={(e) => setFocusNotes(e.target.value)}
              placeholder="Наприклад: 'Студент самостійно розв'язав задачу з пірамідою та перевірив граничні умови...'"
              rows={4}
              className="w-full text-sm p-3.5 rounded-xl border border-stone-300 focus:outline-none focus:ring-2 focus:ring-indigo-500/20 focus:border-indigo-500 text-stone-800"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-stone-100">
            <Button variant="ghost" onClick={() => setIsAiModalOpen(false)} disabled={isGenerating}>
              Скасувати
            </Button>
            <Button
              onClick={handleGenerateAiReport}
              disabled={isGenerating}
              className="bg-indigo-600 hover:bg-indigo-500 text-white font-bold text-sm h-10 px-5"
            >
              {isGenerating ? (
                <>
                  <RefreshCw className="w-4 h-4 mr-2 animate-spin" />
                  Генерація звіту...
                </>
              ) : (
                <>
                  <Sparkles className="w-4 h-4 mr-2" />
                  Згенерувати зріз
                </>
              )}
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
