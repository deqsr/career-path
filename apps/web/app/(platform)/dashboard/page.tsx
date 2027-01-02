"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { currentPracticeReceipt } from "./currentPracticeReceipt";
import { isDashboardOffline, useDashboardOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";
import { Dashboard, DailyPlan, ReadinessData, RetentionMetrics, WeeklyStats, XPProfile } from "@/lib/types";
import { Card } from "@/components/ui/Card";
import { ProgressRing } from "@/components/ui/ProgressRing";
import { ProgressBar } from "@/components/ui/ProgressBar";
import { ReviewSpotlight } from "./ReviewSpotlight";
import { UnfinishedSessions } from "./UnfinishedSessions";
import { AiToolkit } from "./AiToolkit";
import { ReviewPrioritiesCard } from "./ReviewPrioritiesCard";
import { XPBar } from "@/components/ui/XPBar";
import { ArrowRight, CheckCircle2, RotateCcw, BrainCircuit, Activity, Calendar, Sparkles } from "lucide-react";


export default function DashboardPage() {
  const { locale } = useTranslation();
  const offline = useDashboardOffline();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [dashboard, setDashboard] = React.useState<Dashboard | null>(null);
  const [dailyPlan, setDailyPlan] = React.useState<DailyPlan | null>(null);
  const [readiness, setReadiness] = React.useState<ReadinessData | null>(null);
  const [weekly, setWeekly] = React.useState<WeeklyStats | null>(null);
  const [xpProfile, setXpProfile] = React.useState<XPProfile | null>(null);
  const [retentionMetrics, setRetentionMetrics] = React.useState<RetentionMetrics | null>(null);
  const [retentionStatus, setRetentionStatus] = React.useState<"loading" | "legacy" | "ready" | "error">("loading");
  const [isLoading, setIsLoading] = React.useState(true);
  const [reload, setReload] = React.useState(0);
  const [failedSources, setFailedSources] = React.useState<string[]>([]);
  const [needsRefresh, setNeedsRefresh] = React.useState(false);
  React.useEffect(() => { if (offline) setNeedsRefresh(true); }, [offline]);

  React.useEffect(() => {
    let active = true;
    if (isDashboardOffline()) {
      setNeedsRefresh(true);
      setFailedSources(["connection"]);
      setRetentionStatus(previous => previous === "loading" ? "error" : previous);
      setIsLoading(false);
      return;
    }
    setIsLoading(true);
    const load = async () => {
      const failed: string[] = [];
      // Commit each independent result as it arrives. A slow retention request
      // must not hold back the server's next step or activity card.
      async function receive<T>(request: () => Promise<T>, accept: (data: T) => void, source: string) {
        try {
          const data = await request();
          if (active) accept(data);
        } catch {
          if (active) failed.push(source);
        }
      }
      async function receiveRetention() {
        try {
          const metrics = await api.retentionMetrics();
          if (!active) return;
          setRetentionMetrics(metrics);
          setReadiness(null);
          setRetentionStatus("ready");
        } catch (error) {
          if (!active) return;
          if (error instanceof ApiError && error.code === "retention_not_enabled") {
            // Only an explicit server response selects the legacy mode.
            setRetentionMetrics(null);
            setRetentionStatus("legacy");
            if (isDashboardOffline()) failed.push("readiness");
            else await receive(() => api.getReadiness(), setReadiness, "readiness");
          } else {
            failed.push("retention");
            setRetentionStatus(previous => previous === "loading" ? "error" : previous);
          }
        }
      }
      await Promise.all([
        // These two fields share the next-action card; publish them together
        // rather than pair a new action with the previous plan explanation.
        (async () => {
          const [d, plan] = await Promise.allSettled([api.dashboard(), api.dailyPlan()] as const);
          if (!active) return;
          if (d.status === "fulfilled") {
            setDashboard(d.value);
            // A failed plan may not describe the newly received recommendation.
            setDailyPlan(plan.status === "fulfilled" ? plan.value : null);
          } else {
            failed.push("dashboard");
            // A fresh plan may not describe the previous recommendation.
            if (plan.status === "fulfilled") setDailyPlan(null);
          }
          if (plan.status === "rejected") failed.push("plan");
        })(),
        receive(() => api.getWeeklyStats(), setWeekly, "activity"),
        receive(() => api.xpProfile(), setXpProfile, "xp"),
        receiveRetention(),
      ]);
      if (active) {
        setFailedSources(failed);
        setNeedsRefresh(failed.length > 0 || isDashboardOffline());
        setIsLoading(false);
      }
    };
    void load();
    return () => { active = false; };
  }, [reload]);

  const dueCount = retentionStatus === "ready" ? retentionMetrics?.due_objectives
    : retentionStatus === "legacy" ? dashboard?.reviews_due : null;

  // Missing/stale history is not zero. Offer the fixed starter incident only
  // as a generic choice until fresh server data describes prior practice.
  const practice = offline || isLoading || needsRefresh || !dashboard || !Number.isFinite(dashboard.completed_tasks)
    ? "unconfirmed"
    : dashboard.completed_tasks === 0 && !(dueCount != null && dueCount > 0) && !(retentionMetrics && retentionMetrics.sample_count > 0)
      ? "start"
      : "recorded";

  const currentPractice = currentPracticeReceipt(dashboard);
  const reportedLegacyScore = readiness?.overall_percent ?? dashboard?.readiness_percent ?? null;
  const overallScore = currentPractice && reportedLegacyScore !== null
      && Number.isFinite(reportedLegacyScore) && reportedLegacyScore >= 0 && reportedLegacyScore <= 100
    ? reportedLegacyScore : null;
  const quizPercent = retentionStatus === "ready" ? retentionMetrics?.quiz_percent
    : retentionStatus === "legacy" ? dashboard?.quiz_average_percent : null;

  return (
    <div className="min-w-0 space-y-8">
      <UnfinishedSessions offline={offline} reload={reload} />
      <ReviewSpotlight plan={dailyPlan} metrics={retentionMetrics} due={dueCount} stale={offline || needsRefresh || isLoading} />
      <AiToolkit practice={practice} offline={offline} />
      <ReviewPrioritiesCard offline={offline} />
      <div className="rounded-xl border border-stone-200 bg-white p-3 text-sm text-stone-700">
        {offline ? <p role="status" className="text-amber-900">{t("Браузер повідомляє про відсутність з’єднання. Раніше завантажені дані залишаються тут; свіжість не підтверджено. Локальний приклад рев’ю працює без мережі.", "Your browser reports no connection. Previously loaded data remains here; freshness is not confirmed. The local review exercise works offline.")}</p> :
          isLoading ? <p role="status">{t("Оновлюємо дані…", "Refreshing data…")}</p> :
          needsRefresh || failedSources.length > 0 ? <p role="status" className="text-amber-900">{t("Не всі дані вдалося підтвердити. Раніше завантажені значення можуть бути застарілими; відсутні дані не означають нуль.", "Not all data is confirmed. Previously loaded values may be stale; missing data does not mean zero.")}</p> : <p role="status">{t("Дані отримано від сервера.", "Data received from the server.")}</p>}
        <button type="button" disabled={offline || isLoading} onClick={() => { if (!isDashboardOffline()) setReload(value => value + 1); }} className="mt-2 min-h-11 font-semibold text-indigo-700 underline disabled:opacity-50">{t("Оновити дані", "Refresh data")}</button>
      </div>
      {/* Gamification Level Banner */}
      {xpProfile && (locale === "uk" ? <XPBar profile={xpProfile} /> : <Card className="p-5 border-amber-200 bg-amber-50/50"><div className="flex flex-wrap justify-between gap-3 text-sm"><div><p className="font-bold text-stone-900">Level {xpProfile.level} · {xpProfile.xp} XP</p><p className="text-xs text-stone-600">{xpProfile.title} (original title)</p></div><p className="text-stone-600">{xpProfile.xp_to_next} XP to next level</p></div><div className="mt-3"><ProgressBar progress={xpProfile.progress_percent} label="Level progress" /></div></Card>)}

      {locale === "en" && <p className="text-xs text-stone-500">Authored task titles and server recommendations are shown in their original language. Activity and XP are not mastery evidence.</p>}
      {/* Top Hero Section */}
      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-3 gap-6">

        {/* Readiness Score */}
        {retentionStatus === "ready" && retentionMetrics ? <Card className="min-w-0 flex flex-col justify-center p-4 sm:p-8 bg-gradient-to-b from-white to-stone-50/50">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-500">{t("Підтверджені відповіді", "Verified answers")}</h3>
          {retentionMetrics.sample_count === 0 ? <p className="mt-6 text-2xl font-bold text-stone-800">{t("Немає даних", "No data")}</p> :
            <p className="mt-6 text-4xl font-bold text-indigo-800">{retentionMetrics.verified_independent}
              <span className="ml-2 text-sm font-normal text-stone-500">{t("із", "of")} {retentionMetrics.sample_count} {t("спроб", "attempts")}</span></p>}
          <p className="mt-2 text-xs text-stone-500">
            {t("Точність без допомоги:", "Unassisted accuracy:")} {retentionMetrics.verified_percent === null ? t("Немає даних", "No data") : `${retentionMetrics.verified_percent}% ${t("із", "of")} ${retentionMetrics.accuracy_sample_count} ${t("перших перевірених спроб", "first verified attempts")}`}
          </p>
          <dl className="mt-6 grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-stone-500">{t("З допомогою", "Assisted")}</dt><dd className="font-bold">{retentionMetrics.assisted_or_partial}</dd></div>
            <div><dt className="text-stone-500">{t("Самоперевірка", "Self-check")}</dt><dd className="font-bold">{retentionMetrics.self_checked}</dd></div>
            <div><dt className="text-stone-500">{t("Нове практичне завдання", "New practical variant")}</dt><dd className="font-bold">{retentionMetrics.transfer_on_new_variant}</dd></div>
            <div><dt className="text-stone-500">{t("Відкладено ≥24 год", "Delayed ≥24 h")}</dt><dd className="font-bold">{retentionMetrics.delayed_verified}</dd></div>
          </dl>
          <dl className="mt-5 grid grid-cols-2 gap-x-4 gap-y-2 border-t border-stone-200 pt-4 text-xs">
            <div><dt className="text-stone-500">{t("Активний час", "Active time")}</dt><dd className="font-semibold text-stone-800">{Math.round(retentionMetrics.active_seconds / 60)} {t("хв", "min")}</dd></div>
            <div><dt className="text-stone-500">{t("Очікування перевірки", "Verification wait")}</dt><dd className="font-semibold text-stone-800">{retentionMetrics.evaluation_wait_seconds} {t("с", "s")}</dd></div>
            <div><dt className="text-stone-500">{t("Перервані сесії", "Interrupted sessions")}</dt><dd className="font-semibold text-stone-800">{retentionMetrics.interrupted_sessions}</dd></div>
            <div><dt className="text-stone-500">{t("Збої перевірки", "Verification errors")}</dt><dd className="font-semibold text-stone-800">{retentionMetrics.verification_errors}</dd></div>
          </dl>
          <p className="mt-4 text-xs text-stone-500">{t("Завершення уроку й старі самооцінки тут не зараховуються.", "Lesson completion and legacy self-ratings do not count here.")}</p>
        </Card> : retentionStatus === "error" ? <Card className="p-8 text-rose-800" role="alert">
          {t("Не вдалося завантажити підтверджені результати. Скористайтеся кнопкою «Оновити дані».", "Could not load verified results. Use Refresh data and try again.")}
        </Card> : retentionStatus === "loading" ? <Card className="p-8 text-stone-500">{t("Завантажуємо результати…", "Loading results…")}</Card> :
        <Card className="min-w-0 flex flex-col items-center justify-center text-center p-4 sm:p-8 bg-gradient-to-b from-white to-stone-50/50">
          <h3 className="text-sm font-semibold uppercase tracking-wider text-stone-500 mb-6">{t("Зафіксована навчальна активність", "Recorded learning activity")}</h3>
          <p className="mb-4 text-xs text-stone-600">{t("Історичний показник, не підтверджена майстерність.", "Legacy activity measure, not verified mastery.")}</p>
          {overallScore === null ? <p className="text-sm text-stone-600">{t("Немає даних", "No data")}</p> : <ProgressRing progress={overallScore} size={150} strokeWidth={12} />}
          {currentPractice && overallScore !== null && readiness && <div className="w-full mt-6 pt-6 border-t border-stone-100 space-y-2.5 text-left text-xs">
            <div className="flex justify-between text-stone-600 font-medium">
              <span>{t("Практичні таски (40%)", "Practice tasks (40%)")}</span>
              <span className="font-semibold text-stone-900">{readiness.practice_percent}%</span>
            </div>
            <ProgressBar progress={readiness.practice_percent} />

            <div className="flex justify-between text-stone-600 font-medium pt-1">
              <span>{t("Квізи & Теорія (30%)", "Quizzes & theory (30%)")}</span>
              <span className="font-semibold text-stone-900">{readiness.quiz_percent}%</span>
            </div>
            <ProgressBar progress={readiness.quiz_percent} />

            <div className="flex justify-between text-stone-600 font-medium pt-1">
              <span>{t("Інтервальне повторення (20%)", "Spaced review (20%)")}</span>
              <span className="font-semibold text-stone-900">{readiness.review_retention_percent}%</span>
            </div>
            <ProgressBar progress={readiness.review_retention_percent} />

            <div className="flex justify-between text-stone-600 font-medium pt-1">
              <span>{t("Співбесіди (10%)", "Interviews (10%)")}</span>
              <span className="font-semibold text-stone-900">{readiness.interview_percent}%</span>
            </div>
            <ProgressBar progress={readiness.interview_percent} />
          </div>}
        </Card>}

        {/* Next Action */}
        <Card className="min-w-0 lg:col-span-2 flex flex-col justify-between bg-gradient-to-br from-white via-stone-50/70 to-emerald-50/30 border border-stone-200 p-4 sm:p-8 shadow-xs hover:shadow-sm transition-all rounded-2xl relative overflow-hidden">
          <div className="absolute right-0 top-0 w-80 h-80 bg-emerald-500/5 rounded-full blur-3xl pointer-events-none" />
          <div className="relative z-10">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200/60 text-xs font-semibold mb-4">
              <Activity className="w-3.5 h-3.5" />
              <span>{dashboard?.next_action ? t("Рекомендований крок", "Recommended next step") : t("Навігація навчання", "Learning navigation")}</span>
            </div>
            <h2 className="text-2xl sm:text-3xl font-bold mt-1 text-stone-900 tracking-tight [overflow-wrap:anywhere]">
              {dashboard?.next_action || t("Оберіть наступний крок на карті знань", "Choose your next step on the roadmap")}
            </h2>
            {dailyPlan?.why && (
              <p className="text-stone-600 mt-4 leading-relaxed text-sm sm:text-base max-w-2xl [overflow-wrap:anywhere]">
                {dailyPlan.why}
              </p>
            )}
          </div>
          <div className="mt-8 flex flex-wrap gap-4 relative z-10">
            <Link href="/roadmap" className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg bg-indigo-600 px-4 text-center font-semibold text-white shadow-xs hover:bg-indigo-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
              {t("До карти знань", "Open knowledge roadmap")} <ArrowRight aria-hidden="true" className="w-4 h-4 shrink-0" />
            </Link>
            <Link href="/mentor" className="inline-flex min-h-11 w-full sm:w-auto items-center justify-center gap-2 rounded-lg border border-stone-300 bg-white px-4 text-center font-medium text-stone-700 shadow-xs hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-indigo-600">
              <Sparkles aria-hidden="true" className="w-4 h-4 shrink-0 text-amber-500" />
              {t("Запитати ментора", "Ask mentor")}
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
              <p className="text-sm font-medium text-stone-500">{t("Виконано задач поточного курсу", "Current practice tasks completed")}</p>
              <p className="text-2xl font-bold text-stone-900 mt-0.5">
                {currentPractice ? <>{currentPractice.completed} <span className="text-stone-400 text-base font-normal">/ {currentPractice.total}</span></> : t("Не підтверджено", "Unconfirmed")}
              </p>
              {currentPractice && dashboard && Number.isSafeInteger(dashboard.completed_tasks) && dashboard.completed_tasks > currentPractice.completed && (
                <p className="text-xs text-stone-500 mt-1">{t(`Усі зафіксовані виконання, включно з попередніми задачами: ${dashboard.completed_tasks}`, `All recorded completions, including earlier tasks: ${dashboard.completed_tasks}`)}</p>
              )}
            </div>
          </Card>
        </Link>

        <Link href="/reviews" className="block group">
          <Card className="flex items-center p-6 transition-all group-hover:border-amber-300 group-hover:shadow-sm">
            <div className="w-12 h-12 bg-amber-50 text-amber-600 rounded-xl flex items-center justify-center mr-4 shrink-0">
              <RotateCcw className="w-6 h-6" />
            </div>
            <div>
              <p className="text-sm font-medium text-stone-500">{t("Повторити сьогодні", "Due today")}</p>
              <p className="text-2xl font-bold text-stone-900 mt-0.5">
                {dueCount ?? t("Немає даних", "No data")} {dueCount !== null && dueCount !== undefined && <span className="text-xs font-normal text-stone-400">{retentionStatus === "ready" ? t("навчальних цілей", "objectives") : t("карток", "flashcards")}</span>}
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
              <p className="text-sm font-medium text-stone-500">{t("Квізи (середній бал)", "Quizzes (average score)")}</p>
              <p className="text-2xl font-bold text-stone-900 mt-0.5">
                {quizPercent === null || quizPercent === undefined ? t("Немає даних", "No data") : `${Math.round(quizPercent)}%`}
              </p>
            </div>
          </Card>
        </Link>
      </div>

      {/* Weekly Activity & Daily Plan */}
      <div className="grid min-w-0 grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Daily Tasks */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-stone-900">{t("План на сьогодні", "Today's plan")}</h3>
            {dailyPlan?.recommended_minutes && (
              <span className="text-xs font-medium text-stone-500 bg-stone-100 px-2.5 py-1 rounded-full">
                ~{dailyPlan.recommended_minutes} {t("хв", "min")}
              </span>
            )}
          </div>
          {dailyPlan && dailyPlan.next_tasks.length > 0 ? (
            <div className="space-y-3">
              {dailyPlan.next_tasks.map((task) => (
                <Card key={task.id} className="min-w-0 p-4 flex flex-col gap-3 sm:flex-row justify-between sm:items-center hover:border-emerald-200 transition-colors">
                  <div>
                    <h4 className="min-w-0 font-semibold text-stone-900 [overflow-wrap:anywhere]">{task.title}</h4>
                    <p className="text-xs text-stone-500 mt-1">{t("Орієнтовно:", "Estimated:")} ~{task.minutes} {t("хв", "min")}</p>
                  </div>
                  <Link href={`/tasks/${task.id}`} aria-label={t("Почати", "Start") + ": " + task.title} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg border border-stone-300 px-3 text-sm font-semibold text-indigo-700 hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-indigo-600">{t("Почати", "Start")}</Link>
                </Card>
              ))}
            </div>
          ) : (
            <Card className="p-6 text-center text-stone-500">
              <CheckCircle2 className="w-8 h-8 text-emerald-500 mx-auto mb-2" />
              <p className="font-medium text-stone-800">{dailyPlan ? t("У плані більше немає практичних завдань.", "No practice tasks remain in today's plan.") : t("Не вдалося завантажити план на сьогодні.", "Could not load today's plan.")}</p>
              <p className="text-xs text-stone-500 mt-1">{t("Оберіть наступний модуль у карті знань.", "Choose the next module on the roadmap.")}</p>
            </Card>
          )}
        </div>

        {/* 7-Day Activity Chart */}
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-lg font-bold text-stone-900 flex items-center gap-2">
              <Calendar className="w-5 h-5 text-stone-500" />
              {t("Активність за 7 днів", "Activity over 7 days")}
            </h3>
          </div>
          <Card className="p-6">
            {weekly && weekly.length > 0 ? (
              <div className="space-y-4">
                <div className="grid grid-cols-7 gap-2 items-end h-32 pt-4">
                  {weekly.map((day, idx) => {
                    const maxMins = Math.max(1, ...weekly.map((w) => w.minutes_studied));
                    const heightPercent = Math.max(12, Math.min(100, Math.round((day.minutes_studied / maxMins) * 100)));
                    const dayLabel = new Date(day.date).toLocaleDateString(locale === "en" ? "en-US" : "uk-UA", { weekday: "short" });
                    return (
                      <div key={idx} className="flex flex-col items-center gap-1.5 h-full justify-end">
                        <div
                          className={`w-full rounded-md transition-all ${
                            day.tasks_completed > 0 ? "bg-emerald-500" : day.minutes_studied > 0 ? "bg-stone-400" : "bg-stone-100"
                          }`}
                          style={{ height: `${heightPercent}%` }}
                          title={`${day.date}: ${day.minutes_studied} ${t("хв", "min")} (${day.tasks_completed} ${t("тасків", "tasks")})`}
                        />
                        <span className="text-[10px] font-medium text-stone-500 uppercase">{dayLabel}</span>
                      </div>
                    );
                  })}
                </div>
                <div className="flex flex-wrap gap-2 justify-between items-center text-xs text-stone-500 pt-3 border-t border-stone-100">
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded bg-emerald-500 inline-block" />
                    <span>{t("Практика", "Practice")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded bg-stone-400 inline-block" />
                    <span>{t("Навчання", "Learning")}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <span className="w-2.5 h-2.5 rounded bg-stone-100 inline-block" />
                    <span>{t("Відпочинок", "Rest")}</span>
                  </div>
                </div>
              </div>
            ) : (
              <div className="text-center py-8 text-stone-400 text-sm">
                {weekly ? t("Немає зареєстрованої активності за останній тиждень.", "No recorded activity for the last week.") : t("Дані активності не завантажено.", "Activity data not loaded.")}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

