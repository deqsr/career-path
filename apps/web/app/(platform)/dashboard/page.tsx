"use client";

import * as React from "react";
import Link from "next/link";
import { api } from "@/lib/api";
import { Dashboard, DailyPlan, ReadinessData, WeeklyStats, XPProfile } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { XPBar } from "@/components/ui/XPBar";
import { Button } from "@/components/ui/Button";
import { ArrowRight, CheckCircle2, RotateCcw, BrainCircuit, Activity, Calendar, Sparkles } from "lucide-react";


export default function DashboardPage() {
  const [dashboard, setDashboard] = React.useState<Dashboard | null>(null);
  const [dailyPlan, setDailyPlan] = React.useState<DailyPlan | null>(null);
  const [readiness, setReadiness] = React.useState<ReadinessData | null>(null);
  const [weekly, setWeekly] = React.useState<WeeklyStats | null>(null);
  const [xpProfile, setXpProfile] = React.useState<XPProfile | null>(null);
  const [isLoading, setIsLoading] = React.useState(true);

  React.useEffect(() => {
    Promise.all([
      api.dashboard().catch(() => null),
      api.dailyPlan().catch(() => null),
      api.getReadiness().catch(() => null),
      api.getWeeklyStats().catch(() => null),
      api.xpProfile().catch(() => null),
    ]).then(([d, dp, r, w, xp]) => {
      if (d) setDashboard(d);
      if (dp) setDailyPlan(dp);
      if (r) setReadiness(r);
      if (w) setWeekly(w);
      if (xp) setXpProfile(xp);
      setIsLoading(false);
    });
  }, []);


  if (isLoading) {
    return (
      <div className="space-y-6 animate-pulse">
        <div className="h-48 bg-stone-200 rounded-2xl"></div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="h-32 bg-stone-200 rounded-2xl"></div>
          <div className="h-32 bg-stone-200 rounded-2xl"></div>
          <div className="h-32 bg-stone-200 rounded-2xl"></div>
        </div>
      </div>
    );
  }

  const overallScore = readiness?.overall_percent ?? dashboard?.readiness_percent ?? 0;

  return (
    <div className="space-y-8">
      {/* Gamification Level Banner */}
      {xpProfile && <XPBar profile={xpProfile} />}

      {/* Top Hero Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Readiness Score */}
        <Card className="flex flex-col items-center justify-center text-center p-8 bg-gradient-to-b from-white to-stone-50/50">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-500 mb-6">Готовність до офферу</h3>
          <ProgressRing progress={overallScore} size={150} strokeWidth={12} />
          <div className="w-full mt-6 pt-6 border-t border-stone-100 space-y-2.5 text-left text-xs">
            <div className="flex justify-between text-stone-600 font-medium">
              <span>Практичні таски (40%)</span>
              <span className="font-semibold text-stone-900">{readiness?.practice_percent ?? 0}%</span>
            </div>
            <ProgressBar progress={readiness?.practice_percent ?? 0} />

            <div className="flex justify-between text-stone-600 font-medium pt-1">
              <span>Квізи & Теорія (30%)</span>
              <span className="font-semibold text-stone-900">{readiness?.quiz_percent ?? 0}%</span>
            </div>
            <ProgressBar progress={readiness?.quiz_percent ?? 0} />

            <div className="flex justify-between text-stone-600 font-medium pt-1">
              <span>Інтервальне повторення (20%)</span>
              <span className="font-semibold text-stone-900">{readiness?.review_retention_percent ?? 0}%</span>
            </div>
            <ProgressBar progress={readiness?.review_retention_percent ?? 0} />

            <div className="flex justify-between text-stone-600 font-medium pt-1">
              <span>Співбесіди (10%)</span>
              <span className="font-semibold text-stone-900">{readiness?.interview_percent ?? 0}%</span>
            </div>
            <ProgressBar progress={readiness?.interview_percent ?? 0} />
          </div>
        </Card>

        {/* Next Action */}
        <Card className="lg:col-span-2 flex flex-col justify-between bg-gradient-to-br from-white via-stone-50/70 to-emerald-50/30 border border-stone-200 p-8 shadow-xs hover:shadow-sm transition-all rounded-2xl relative overflow-hidden">
          <div className="absolute right-0 top-0 w-80 h-80 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-xs font-semibold mb-4">
              <Activity className="w-3.5 h-3.5" />
              <span>Рекомендований крок</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1 text-stone-900 tracking-tight">
              {dashboard?.next_action || "Продовжте навчання з наступного модуля"}
            </h2>
            {dailyPlan?.why && (
              <p className="text-stone-600 mt-4 leading-relaxed text-sm sm:text-base max-w-2xl">
                {dailyPlan.why}
              </p>
            )}
          </div>
          <div className="mt-8 flex flex-wrap gap-4 relative z-10">
            <Link href="/roadmap">
              <Button className="bg-indigo-600 text-white hover:bg-indigo-700 font-semibold shadow-xs">
                До карти знань <ArrowRight className="ml-2 w-4 h-4" />
              </Button>
            </Link>
            <Link href="/mentor">
              <Button variant="secondary" className="bg-white text-stone-700 hover:bg-stone-50 border border-stone-300 font-medium shadow-xs">
                <Sparkles className="mr-2 w-4 h-4 text-amber-500" />
                Запитати ментора
              </Button>
            </Link>
          </div>
        </Card>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Link href="/roadmap" className="block group">
          <Card className="flex items-center p-6 transition-all group-hover:border-emerald-300 group-hover:shadow-sm">
            <div className="w-12 h-12 bg-emerald-50 text-emerald-600 rounded-xl flex items-center justify-center mr-4 shrink-0">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-stone-500">Практик виконано</p>
              <p className="text-2xl font-bold text-stone-900 mt-0.5">
                {dashboard?.completed_tasks || 0} <span className="text-stone-400 text-base font-normal">/ {dashboard?.total_tasks || 0}</span>
              </p>
            </div>
          </Card>
        </Link>

        <Link href="/reviews" className="block group">
          <Card className="flex items-center p-6 transition-all group-hover:border-amber-300 group-hover:shadow-sm">
            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center mr-4 shrink-0">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-stone-500">Повторити сьогодні</p>
              <p className="text-2xl font-bold text-stone-900 mt-0.5">
                {dashboard?.reviews_due || 0} <span className="text-xs font-normal text-stone-400">карток SM-2</span>
              </p>
            </div>
          </Card>
        </Link>

        <Link href="/interviews" className="block group">
          <Card className="flex items-center p-6 transition-all group-hover:border-indigo-300 group-hover:shadow-sm">
            <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-xl flex items-center justify-center mr-4 shrink-0">
              <BrainCircuit className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-stone-500">Квізи (середній бал)</p>
              <p className="text-2xl font-bold text-stone-900 mt-0.5">
                {dashboard?.quiz_average_percent ? `${Math.round(dashboard.quiz_average_percent)}%` : "—"}
              </p>
            </div>
          </Card>
        </Link>
      </div>

      {/* Weekly Activity & Daily Plan */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Tasks */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-stone-900">План на сьогодні</h3>
            {dailyPlan?.recommended_minutes && (
              <span className="text-xs font-medium text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full">
                ~{dailyPlan.recommended_minutes} хв
              </span>
            )}
          </div>
          {dailyPlan && dailyPlan.next_tasks.length > 0 ? (
            <div className="space-y-3">
              {dailyPlan.next_tasks.map((task) => (
                <Card key={task.id} className="p-4 flex justify-between items-center hover:border-emerald-200 transition-colors">
                  <div>
                    <h4 className="font-semibold text-stone-900">{task.title}</h4>
                    <p className="text-xs text-stone-500 mt-1">Орієнтовно: ~{task.minutes} хв</p>
                  </div>
                  <Link href={`/tasks/${task.id}`}>
                    <Button variant="secondary" size="sm">Почати</Button>
                  </Link>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-6 text-center text-stone-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="font-medium text-stone-800">Усі завдання на сьогодні виконано!</p>
              <p className="text-xs text-stone-500 mt-1">Оберіть наступний модуль у карті знань.</p>
            </Card>
          )}
        </div>

        {/* 7-Day Activity Chart */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-stone-500" />
              Активність за 7 днів
            </h3>
          </div>
          <Card className="p-6">
            {weekly && weekly.length > 0 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
                  {weekly.map((day, idx) => {
                    const maxMins = Math.max(1, ...weekly.map((w) => w.minutes_studied));
                    const heightPercent = Math.max(12, Math.min(100, Math.round((day.minutes_studied / maxMins) * 100)));
                    const dayLabel = new Date(day.date).toLocaleDateString("uk-UA", { weekday: "short" });
                    return (
                      <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <div
                          className={`w-full rounded-md transition-all ${
                            day.tasks_completed > 0 ? "bg-emerald-500" : day.minutes_studied > 0 ? "bg-stone-400" : "bg-stone-100"
                          }`}
                          style={{ height: `${heightPercent}%` }}
                          title={`${day.date}: ${day.minutes_studied} хв (${day.tasks_completed} тасків)`}
                        />
                        <span className="text-[10px] font-medium text-stone-500 uppercase">{dayLabel}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex justify-between items-center text-xs text-stone-500 pt-3 border-t border-stone-100">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" />
                    <span>Практика</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded bg-stone-400 inline-block" />
                    <span>Навчання</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded bg-stone-100 inline-block" />
                    <span>Відпочинок</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-stone-400 text-sm">
                Немає даних активності за останній тиждень.
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

