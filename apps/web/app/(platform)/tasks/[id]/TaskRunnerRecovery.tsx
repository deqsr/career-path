"use client";

import Link from "next/link";
import { Button } from "@/components/ui/Button";
import type { TaskRunSnapshot } from "@/components/tasks/TaskRunCoach";

export function TaskRunnerRecovery({ run, earlierRevision, offline, busy, locale, lessonId, moduleId, onRetry, onNavigate }: {
  run: Pick<TaskRunSnapshot, "stdout" | "stderr">;
  earlierRevision: boolean;
  offline: boolean;
  busy: boolean;
  locale: "uk" | "en";
  lessonId?: string | null;
  moduleId: string;
  onRetry: () => void;
  onNavigate: (event: { preventDefault: () => void }) => void;
}) {
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  return (
    <section aria-label={t("Runner recovery", "Відновлення запуску")} className="space-y-3 rounded-md border border-amber-300 bg-amber-50 p-3 font-sans text-sm text-amber-950 [overflow-wrap:anywhere]">
      <div>
        <h3 className="font-semibold text-amber-950">{t("No confirmed runner result", "Немає підтвердженого результату запуску")}</h3>
        <p className="mt-1 text-sm leading-relaxed">
          {t("Execution could not be confirmed. No code error was diagnosed, no failed attempt was counted, and no progress save was requested for this run. Do not rewrite your solution based on this status alone.", "Виконання не підтверджено. Помилку коду не встановлено, невдалу спробу не зараховано, запит на збереження прогресу не надсилався. Не змінюйте розв’язок лише через цей статус.")}
        </p>
        {earlierRevision && <p className="mt-1 text-xs font-medium text-amber-950">
          {t("The editor has changed. This status describes the earlier submission; retry will send your current code.", "Код у редакторі змінено. Цей статус описує попереднє надсилання; повторний запуск надішле поточний код.")}
        </p>}
      </div>
      {(run.stdout || run.stderr) && <details className="rounded-lg border border-amber-200 p-2 text-xs">
        <summary className="cursor-pointer min-h-11 py-3 font-medium text-amber-950 focus-visible:ring-2 focus-visible:ring-primary-focus">{t("Unconfirmed service details", "Непідтверджені відомості сервісу")}</summary>
        <div className="mt-2 max-h-44 overflow-auto space-y-2 text-text-secondary">
          {run.stdout && <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">{run.stdout}</pre>}
          {run.stderr && <pre className="whitespace-pre-wrap [overflow-wrap:anywhere]">{run.stderr}</pre>}
        </div>
      </details>}
      <div className="border-t border-amber-200 pt-3">
        <h4 className="font-semibold">{t("Keep learning without a run", "Продовжуйте навчання без запуску")}</h4>
        <p className="mt-1 text-sm leading-relaxed text-text-secondary">
          {t("Choose one acceptance criterion. Trace a tiny example through your code by hand and record the expected output before your next run. This is a self-check, not a verified result.", "Оберіть один критерій приймання. Пройдіть маленький приклад вручну по коду й запишіть очікуваний вивід перед наступним запуском. Це самоперевірка, а не підтверджений результат.")}
        </p>
      </div>
      {offline && <p className="text-xs text-amber-950">{t("Your browser reports no connection. Keep editing or tracing here; retry when connected.", "Браузер повідомляє про відсутність зв’язку. Продовжуйте редагувати код або перевіряти його вручну; повторіть запуск після відновлення зв’язку.")}</p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={offline || busy} onClick={onRetry}>
          {t("Retry current code", "Повторити запуск поточного коду")}
        </Button>
        {!offline && <Link href={lessonId ? `/lessons/${lessonId}` : `/modules/${moduleId}`} prefetch={false} onNavigate={onNavigate}
          className="inline-flex min-h-11 max-w-full items-center justify-center rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm font-medium text-text-primary hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-primary-focus">
          {lessonId ? t("Review linked lesson", "Переглянути пов’язаний урок") : t("Review module topics", "Переглянути теми модуля")}
        </Link>}
      </div>
      <p className="text-[13px] text-text-secondary">{t("Nothing will be retried automatically.", "Повторного запуску автоматично не буде.")}</p>
    </section>
  );
}
