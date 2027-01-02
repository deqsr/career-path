"use client";

import * as React from "react";
import Link from "next/link";
import { api, ApiError } from "@/lib/api";
import { currentPracticeReceipt } from "./currentPracticeReceipt";
import { isDashboardOffline, useDashboardOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";
import { Dashboard, DailyPlan, ReadinessData, RetentionMetrics, WeeklyStats, XPProfile } from "@/lib/types";
import { ReviewSpotlight } from "./ReviewSpotlight";
import { UnfinishedSessions } from "./UnfinishedSessions";
import { AiToolkit } from "./AiToolkit";
import { ReviewPrioritiesCard } from "./ReviewPrioritiesCard";
import { ArrowRight } from "lucide-react";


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

  const stale = offline || needsRefresh || isLoading;
  const firstTask = dailyPlan?.next_tasks[0];
  const reviewDue = dueCount != null && dueCount > 0;
  const nextHref = reviewDue ? "/reviews" : firstTask ? `/tasks/${encodeURIComponent(firstTask.id)}` : "/roadmap";
  const nextTitle = reviewDue
    ? t("Перевірити те, що час повторити", "Review what is due")
    : firstTask?.title || dashboard?.next_action || t("Обери наступний крок на карті знань", "Choose your next step on the roadmap");
  const nextLabel = reviewDue ? t("До повторення", "Start review") : firstTask ? t("Продовжити практику", "Continue practice") : t("До карти знань", "Open knowledge roadmap");
  const linkClass = "inline-flex min-h-11 max-w-full items-center gap-2 text-sm font-semibold text-primary-ink underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-primary-focus";

  return (
    <div className="min-w-0 space-y-7 sm:space-y-8">
      <header className="flex min-w-0 flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
        <div className="min-w-0">
          <p className="font-mono text-xs tracking-wide text-text-muted">{t("РОБОЧИЙ ПРОСТІР / СЬОГОДНІ", "WORKSPACE / TODAY")}</p>
          <h1 className="mt-2 text-3xl font-bold leading-tight text-text-primary sm:text-4xl">{t("Твій навчальний день", "Your learning day")}</h1>
        </div>
        <div className="min-w-0 max-w-full text-sm text-text-secondary sm:max-w-md">
          {offline ? <p role="status" className="text-amber-900">{t("Браузер повідомляє про відсутність з’єднання. Раніше завантажені дані залишаються тут; свіжість не підтверджено. Локальний приклад рев’ю працює без мережі.", "Your browser reports no connection. Previously loaded data remains here; freshness is not confirmed. The local review exercise works offline.")}</p> :
            isLoading ? <p role="status">{t("Оновлюємо дані…", "Refreshing data…")}</p> :
            needsRefresh || failedSources.length > 0 ? <p role="status" className="text-amber-900">{t("Не всі дані вдалося підтвердити. Раніше завантажені значення можуть бути застарілими; відсутні дані не означають нуль.", "Not all data is confirmed. Previously loaded values may be stale; missing data does not mean zero.")}</p> : <p role="status">{t("Дані отримано від сервера.", "Data received from the server.")}</p>}
          <button type="button" disabled={offline || isLoading} onClick={() => { if (!isDashboardOffline()) setReload(value => value + 1); }} className={`${linkClass} disabled:opacity-50`}>{t("Оновити дані", "Refresh data")}</button>
        </div>
      </header>

      <UnfinishedSessions offline={offline} reload={reload} />

      <section aria-labelledby="today-title" className="min-w-0 rounded-lg border border-primary-border bg-surface-raised p-5 sm:p-7">
        <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
          <p className="font-mono text-xs font-medium uppercase tracking-wide text-primary-ink">{dashboard?.next_action || reviewDue || firstTask ? t("Наступний крок", "Next learning action") : t("Навігація навчання", "Learning navigation")}</p>
          {dailyPlan?.recommended_minutes != null && <span className="text-sm tabular-nums text-text-secondary">~{dailyPlan.recommended_minutes} {t("хв у плані", "min in today's plan")}</span>}
        </div>
        <h2 id="today-title" className="mt-3 max-w-4xl text-2xl font-semibold leading-tight [overflow-wrap:anywhere] sm:text-3xl">{nextTitle}</h2>
        {reviewDue && <p className="mt-2 text-sm text-text-secondary tabular-nums">{t("На повторення:", "Due for review:")} {dueCount} {retentionStatus === "ready" ? t("навчальних цілей", "objectives") : t("карток", "flashcards")}</p>}
        {firstTask && !reviewDue && <p className="mt-2 text-sm text-text-secondary">{t("Орієнтовно:", "Estimated:")} ~{firstTask.minutes} {t("хв", "min")}</p>}
        {dailyPlan?.why && <p className="mt-3 max-w-3xl text-sm leading-relaxed text-text-secondary [overflow-wrap:anywhere]">{t("Контекст плану:", "Plan context:")} {dailyPlan.why}</p>}
        {dashboard?.next_action && dashboard.next_action !== nextTitle && <p className="mt-3 text-sm leading-relaxed text-text-secondary [overflow-wrap:anywhere]">{t("Рекомендація сервера:", "Server recommendation:")} {dashboard.next_action}</p>}
        {stale && (reviewDue || firstTask || dashboard) && <p className="mt-3 text-sm font-medium text-amber-900">{t("Раніше завантажено · свіжість не підтверджено", "Previously loaded · freshness unconfirmed")}</p>}
        <div className="mt-5 flex min-w-0 flex-wrap items-center gap-x-5 gap-y-2">
          <Link href={nextHref} className="inline-flex min-h-12 max-w-full items-center justify-center gap-2 rounded-md bg-primary px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-primary-focus focus-visible:ring-offset-2">
            {nextLabel}<ArrowRight aria-hidden="true" className="size-4 shrink-0" />
          </Link>
          {nextHref !== "/roadmap" && <Link href="/roadmap" className={linkClass}>{t("Карта знань", "Knowledge roadmap")}</Link>}
          <Link href="/mentor" className={linkClass}>{t("Запитати ментора", "Ask mentor")}</Link>
          {practice !== "recorded" && <Link href="/debugging-lab" className={linkClass}>{t("Навчальний інцидент без AI", "Practice incident (no AI needed)")}</Link>}
        </div>
        {locale === "en" && <p className="mt-3 text-xs leading-relaxed text-text-muted">Authored task titles and server recommendations are shown in their original language.</p>}
      </section>

      <section aria-labelledby="evidence-title" className="min-w-0 space-y-3">
        <div>
          <h2 id="evidence-title" className="text-2xl font-semibold">{t("Що зафіксовано", "What has been recorded")}</h2>
          <p className="mt-1 text-sm text-text-secondary">{t("Виконання задач, активність і XP не підтверджують майстерність.", "Task completion, activity and XP are not mastery evidence.")}</p>
        </div>
        <div className="min-w-0 overflow-hidden rounded-lg border border-border bg-surface-raised">
          <div className="grid min-w-0 divide-y divide-border sm:grid-cols-3 sm:divide-x sm:divide-y-0">
            <div className="min-w-0 p-4 sm:p-5">
              <Link href="/roadmap" className={linkClass}>{t("Виконано задач поточного курсу", "Current practice tasks completed")}</Link>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-text-primary">{currentPractice ? <>{currentPractice.completed} <span className="text-base font-normal text-text-secondary">/ {currentPractice.total}</span></> : t("Не підтверджено", "Unconfirmed")}</p>
              {currentPractice && dashboard && Number.isSafeInteger(dashboard.completed_tasks) && dashboard.completed_tasks > currentPractice.completed && <p className="mt-1 text-xs leading-relaxed text-text-secondary">{t(`Усі зафіксовані виконання, включно з попередніми задачами: ${dashboard.completed_tasks}`, `All recorded completions, including earlier tasks: ${dashboard.completed_tasks}`)}</p>}
            </div>
            <div className="min-w-0 p-4 sm:p-5">
              <Link href="/reviews" className={linkClass}>{t("Повторити сьогодні", "Due today")}</Link>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-text-primary">{dueCount ?? t("Немає даних", "No data")} {dueCount != null && <span className="text-sm font-normal text-text-secondary">{retentionStatus === "ready" ? t("навчальних цілей", "objectives") : t("карток", "flashcards")}</span>}</p>
            </div>
            <div className="min-w-0 p-4 sm:p-5">
              <Link href="/interviews" className={linkClass}>{t("Квізи (середній бал)", "Quizzes (average score)")}</Link>
              <p className="mt-1 text-2xl font-semibold tabular-nums text-text-primary">{quizPercent == null ? t("Немає даних", "No data") : `${Math.round(quizPercent)}%`}</p>
            </div>
          </div>
          <div className="min-w-0 border-t border-border p-4 sm:p-5">
            {retentionStatus === "ready" && retentionMetrics ? <>
              <h3 className="text-lg font-semibold">{t("Підтверджені відповіді", "Verified answers")}</h3>
              <div className="mt-3 grid min-w-0 gap-4 md:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
                <div>
                  {retentionMetrics.sample_count === 0 ? <p className="text-2xl font-semibold text-text-primary">{t("Немає даних", "No data")}</p> :
                    <p className="text-4xl font-semibold tabular-nums text-primary-ink">{retentionMetrics.verified_independent}<span className="ml-2 text-sm font-normal text-text-secondary">{t("із", "of")} {retentionMetrics.sample_count} {t("спроб", "attempts")}</span></p>}
                  <p className="mt-2 text-sm leading-relaxed text-text-secondary">{t("Точність без допомоги:", "Unassisted accuracy:")} {retentionMetrics.verified_percent === null ? t("Немає даних", "No data") : `${retentionMetrics.verified_percent}% ${t("із", "of")} ${retentionMetrics.accuracy_sample_count} ${t("перших перевірених спроб", "first verified attempts")}`}</p>
                  <p className="mt-2 text-xs leading-relaxed text-text-secondary">{t("Завершення уроку й старі самооцінки тут не зараховуються.", "Lesson completion and legacy self-ratings do not count here.")}</p>
                </div>
                <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-3 text-sm md:border-l md:border-border md:pl-5">
                  <div><dt className="text-text-secondary">{t("З допомогою", "Assisted")}</dt><dd className="font-semibold tabular-nums">{retentionMetrics.assisted_or_partial}</dd></div>
                  <div><dt className="text-text-secondary">{t("Самоперевірка", "Self-check")}</dt><dd className="font-semibold tabular-nums">{retentionMetrics.self_checked}</dd></div>
                  <div><dt className="text-text-secondary">{t("Нове практичне завдання", "New practical variant")}</dt><dd className="font-semibold tabular-nums">{retentionMetrics.transfer_on_new_variant}</dd></div>
                  <div><dt className="text-text-secondary">{t("Відкладено ≥24 год", "Delayed ≥24 h")}</dt><dd className="font-semibold tabular-nums">{retentionMetrics.delayed_verified}</dd></div>
                </dl>
              </div>
              <details className="mt-4 border-t border-border pt-3">
                <summary className="min-h-11 cursor-pointer text-sm font-semibold text-primary-ink">{t("Деталі часу й перевірок", "Time and verification details")}</summary>
                <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm sm:grid-cols-4">
                  <div><dt className="text-text-secondary">{t("Активний час", "Active time")}</dt><dd className="font-semibold tabular-nums">{Math.round(retentionMetrics.active_seconds / 60)} {t("хв", "min")}</dd></div>
                  <div><dt className="text-text-secondary">{t("Очікування перевірки", "Verification wait")}</dt><dd className="font-semibold tabular-nums">{retentionMetrics.evaluation_wait_seconds} {t("с", "s")}</dd></div>
                  <div><dt className="text-text-secondary">{t("Перервані сесії", "Interrupted sessions")}</dt><dd className="font-semibold tabular-nums">{retentionMetrics.interrupted_sessions}</dd></div>
                  <div><dt className="text-text-secondary">{t("Збої перевірки", "Verification errors")}</dt><dd className="font-semibold tabular-nums">{retentionMetrics.verification_errors}</dd></div>
                </dl>
              </details>
            </> : retentionStatus === "error" ? <p role="alert" className="text-sm font-medium text-rose-800">{t("Не вдалося завантажити підтверджені результати. Скористайтеся кнопкою «Оновити дані».", "Could not load verified results. Use Refresh data and try again.")}</p>
              : retentionStatus === "loading" ? <p role="status" className="text-sm text-text-secondary">{t("Завантажуємо результати…", "Loading results…")}</p>
              : <>
                <h3 className="text-lg font-semibold">{t("Зафіксована навчальна активність", "Recorded learning activity")}</h3>
                <p className="mt-1 text-sm text-text-secondary">{t("Історичний показник, не підтверджена майстерність.", "Legacy activity measure, not verified mastery.")}</p>
                <p className="mt-3 text-3xl font-semibold tabular-nums text-text-primary">{overallScore === null ? t("Немає даних", "No data") : <>{Math.round(overallScore)} <span className="text-base font-normal text-text-secondary">/ 100</span></>}</p>
                {currentPractice && overallScore !== null && readiness && <dl className="mt-4 grid min-w-0 grid-cols-2 gap-3 border-t border-border pt-3 text-sm lg:grid-cols-4">
                  {[
                    [t("Практичні таски (40%)", "Practice tasks (40%)"), readiness.practice_percent],
                    [t("Квізи & Теорія (30%)", "Quizzes & theory (30%)"), readiness.quiz_percent],
                    [t("Інтервальне повторення (20%)", "Spaced review (20%)"), readiness.review_retention_percent],
                    [t("Співбесіди (10%)", "Interviews (10%)"), readiness.interview_percent],
                  ].map(([label, value]) => <div key={label}><dt className="text-text-secondary">{label}</dt><dd className="font-semibold tabular-nums">{typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 100 ? `${value}%` : t("Не підтверджено", "Unconfirmed")}</dd></div>)}
                </dl>}
              </>}
          </div>
        </div>
      </section>

      <section aria-labelledby="plan-title" className="grid min-w-0 gap-6 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="min-w-0">
          <h2 id="plan-title" className="text-xl font-semibold">{t("План на сьогодні", "Today's plan")}</h2>
          <div className="mt-3 divide-y divide-border overflow-hidden rounded-lg border border-border bg-surface-raised">
            {dailyPlan && dailyPlan.next_tasks.length > 0 ? dailyPlan.next_tasks.map(task => <div key={task.id} className="flex min-w-0 flex-wrap items-center justify-between gap-2 p-4">
              <div className="min-w-0 flex-1"><h3 className="font-semibold [overflow-wrap:anywhere]">{task.title}</h3><p className="mt-1 text-xs text-text-secondary tabular-nums">{t("Орієнтовно:", "Estimated:")} ~{task.minutes} {t("хв", "min")}</p></div>
              <Link href={`/tasks/${encodeURIComponent(task.id)}`} aria-label={t("Почати", "Start") + ": " + task.title} className={linkClass}>{t("Почати", "Start")}<ArrowRight aria-hidden="true" className="size-4 shrink-0" /></Link>
            </div>) : <div className="p-4 text-sm text-text-secondary"><p>{dailyPlan ? t("У плані більше немає практичних завдань.", "No practice tasks remain in today's plan.") : t("Не вдалося завантажити план на сьогодні.", "Could not load today's plan.")}</p><Link href="/roadmap" className={linkClass}>{t("Оберіть наступний модуль у карті знань.", "Choose the next module on the roadmap.")}</Link></div>}
          </div>
        </div>
        <div className="min-w-0">
          <h2 className="text-xl font-semibold">{t("Активність за 7 днів", "Activity over 7 days")}</h2>
          <div className="mt-3 rounded-lg border border-border bg-surface-raised p-4">
            {weekly && weekly.length > 0 ? <ul className="divide-y divide-border text-xs text-text-secondary">
              {weekly.map((day, idx) => {
                const maxMins = Math.max(1, ...weekly.map(w => w.minutes_studied));
                const percent = Math.min(100, Math.max(0, (day.minutes_studied / maxMins) * 100));
                const dayLabel = new Date(day.date).toLocaleDateString(locale === "en" ? "en-US" : "uk-UA", { weekday: "short" });
                return <li key={idx} className="grid min-w-0 grid-cols-[3rem_minmax(0,1fr)_auto] items-center gap-2 py-2">
                  <span className="font-medium">{dayLabel}</span><span aria-hidden="true" className="h-2 min-w-0 rounded-sm bg-surface-alt"><span className="block h-full rounded-sm bg-primary" style={{ width: `${percent}%` }} /></span>
                  <span className="tabular-nums text-right">{day.minutes_studied} {t("хв", "min")} · {day.tasks_completed} {t("задач", "tasks")}</span>
                </li>;
              })}
            </ul> : <p className="text-sm text-text-secondary">{weekly ? t("Немає зареєстрованої активності за останній тиждень.", "No recorded activity for the last week.") : t("Дані активності не завантажено.", "Activity data not loaded.")}</p>}
            {xpProfile && <div className="mt-3 border-t border-border pt-3 text-xs leading-relaxed text-text-secondary">
              <p className="font-medium text-text-primary tabular-nums">{t("Рівень", "Level")} {xpProfile.level} · {xpProfile.xp} XP · {xpProfile.progress_percent}%</p>
              <p>{xpProfile.title} · {xpProfile.xp_to_next} XP {t("до наступного рівня", "to next level")}. {t("XP не є доказом майстерності.", "XP is not mastery evidence.")}</p>
            </div>}
          </div>
        </div>
      </section>

      <AiToolkit practice={practice} offline={offline} />
      <ReviewPrioritiesCard offline={offline} />
      <ReviewSpotlight />
    </div>
  );
}
