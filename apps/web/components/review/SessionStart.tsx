"use client";

import { useTranslation } from "@/lib/i18n";

type Home = {
  due_count: number;
  new_count: number;
  next_due_at: string | null;
  active_session_id: string | null;
  active_practice_session_id: string | null;
  recent_completed_session_id: string | null;
  coverage_limitations: string;
  completed_lesson_count: number;
  uncovered_completed_lessons: number;
};

export function SessionStart({ home, busy, onStart, onResume, onPractice, onResumePractice, onHistory }: {
  home: Home; busy: boolean; onStart: (seconds: 600 | 900) => void; onResume: () => void;
  onPractice: () => void; onResumePractice: () => void; onHistory: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const hasDailySession = Boolean(home.active_session_id);
  const hasDailyWork = home.due_count + home.new_count > 0;
  const dailyIsPrimary = hasDailySession || hasDailyWork;
  const primary = "min-h-11 rounded-lg bg-primary px-4 py-2.5 text-center text-sm font-semibold text-white hover:bg-primary-hover focus-visible:ring-2 focus-visible:ring-primary-focus focus-visible:ring-offset-2 disabled:opacity-50";
  const secondary = "min-h-11 rounded-lg border border-control-border bg-surface-raised px-4 py-2.5 text-center text-sm font-semibold text-text-primary hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-primary-focus focus-visible:ring-offset-2 disabled:opacity-50";
  return (
    <section aria-labelledby="review-start-title" className="min-w-0 rounded-lg border border-border bg-surface-raised p-4 sm:p-6">
      <h1 id="review-start-title" className="text-2xl font-bold tracking-tight text-text-primary sm:text-3xl">{t("Повторення на сьогодні", "Today's review")}</h1>
      <p className="mt-2 text-sm leading-relaxed text-text-secondary sm:text-base">{t("Згадайте вивчене на конкретних прикладах", "Recall what you learned through concrete examples")}</p>
      <dl className="mt-4 grid grid-cols-2 gap-3 border-y border-border py-3 sm:max-w-sm">
        <div className="min-w-0"><dt className="text-sm text-text-secondary">{t("До повторення", "Objectives due")}</dt><dd className="mt-0.5 text-2xl font-semibold tabular-nums text-text-primary">{home.due_count}</dd></div>
        <div className="min-w-0 border-l border-border pl-3"><dt className="text-sm text-text-secondary">{t("Нові у вивчених уроках", "New in completed lessons")}</dt><dd className="mt-0.5 text-2xl font-semibold tabular-nums text-text-primary">{home.new_count}</dd></div>
      </dl>
      <div className="mt-4 grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        {hasDailySession ? (
          <button type="button" onClick={onResume} disabled={busy} className={`${primary} col-span-2`}>
            {t("Продовжити сесію", "Resume session")}
          </button>
        ) : (
          <>
            <button type="button" onClick={() => onStart(600)} disabled={busy || !hasDailyWork}
              className={dailyIsPrimary ? primary : secondary}>
              {t("Почати · 10 хв", "Start · 10 min")}
            </button>
            <button type="button" onClick={() => onStart(900)} disabled={busy || !hasDailyWork} className={secondary}>
              {t("Почати · 15 хв", "Start · 15 min")}
            </button>
          </>
        )}
      </div>
      {!hasDailyWork && (
        <p className="mt-3 border-l-2 border-primary-border pl-3 text-sm leading-relaxed text-text-secondary" role="status">
          {home.completed_lesson_count === 0 ? t("Завершіть перший урок, щоб відкрити повторення.", "Complete the first lesson to unlock reviews.") :
            home.uncovered_completed_lessons > 0 ? t("Матеріали повторення для цієї теми готуються.", "Review material for this topic is being prepared.") :
              t("Сьогодні немає доступних завдань. Поверніться, коли настане наступний термін.", "No tasks available today. Return when the next review is due.")}
          {home.next_due_at && ` ${t("Наступний термін:", "Next due:")} ${new Date(home.next_due_at).toLocaleString(locale === "en" ? "en-US" : "uk-UA")}.`}
        </p>
      )}
      <div className="mt-5 border-t border-border pt-4 sm:flex sm:items-center sm:justify-between sm:gap-4">
        <p className="mb-3 max-w-xl text-sm leading-relaxed text-text-secondary sm:mb-0">{t("Окремо потренуйте вивчене на іншому прикладі. Рання практика не переносить дату повторення і не дає XP.", "Practise on a different example separately. Early practice does not change the review date or award XP.")}</p>
        <button type="button" disabled={busy} onClick={home.active_practice_session_id ? onResumePractice : onPractice}
          className={`${dailyIsPrimary ? secondary : primary} w-full shrink-0 sm:w-auto`}>
          {home.active_practice_session_id ? t("Продовжити практику", "Resume practice") : t("Вільна практика", "Free practice")}
        </button>
      </div>
      {home.recent_completed_session_id && <button type="button" disabled={busy} onClick={onHistory}
        className="mt-3 min-h-11 text-left text-sm font-semibold text-primary-ink underline underline-offset-4 focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">{t("Переглянути останню сесію та оцінки", "View last session and results")}</button>}
      <p className="mt-2 text-xs leading-relaxed text-text-muted [overflow-wrap:anywhere]">{home.coverage_limitations}</p>
    </section>
  );
}
