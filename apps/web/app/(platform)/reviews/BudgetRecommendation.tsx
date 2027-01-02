"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { isBrowserOffline } from "@/components/review/connection";

type Recommendation = Awaited<ReturnType<typeof api.retentionBudgetRecommendation>>;

export function BudgetRecommendation({ offline }: { offline: boolean }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [result, setResult] = React.useState<Recommendation | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const [pending, setPending] = React.useState(true);
  const [stale, setStale] = React.useState(false);
  const epoch = React.useRef(0);

  React.useEffect(() => {
    const invalidate = () => { epoch.current += 1; setStale(true); setPending(false); };
    if (isBrowserOffline()) invalidate();
    window.addEventListener("offline", invalidate);
    return () => window.removeEventListener("offline", invalidate);
  }, []);

  React.useEffect(() => {
    if (isBrowserOffline()) { setStale(true); setPending(false); return; }
    let current = true;
    const requestEpoch = ++epoch.current;
    const valid = () => current && requestEpoch === epoch.current;
    setPending(true);
    api.retentionBudgetRecommendation().then(data => {
      if (valid()) { setResult(data); setFailed(false); setStale(false); }
    }).catch(() => {
      if (valid()) { setFailed(true); setStale(true); }
    }).finally(() => { if (valid()) setPending(false); });
    return () => { current = false; };
  }, [retry]); // Connectivity changes do not trigger reads.

  const refresh = () => {
    if (offline || pending || isBrowserOffline()) return;
    setPending(true); setRetry(value => value + 1);
  };
  const needsRefresh = offline || stale || failed || pending;
  const freshness = needsRefresh && <div role="status" className="mt-2 text-xs text-amber-800">
    {pending ? t("Оновлюємо пораду…", "Refreshing suggestion…")
      : result ? t("Раніше завантажена порада; актуальність не підтверджено.", "Previously loaded suggestion; freshness unconfirmed.")
      : t("Порада недоступна. Оберіть 10 або 15 хв самостійно.", "Suggestion unavailable. Choose 10 or 15 minutes yourself.")}
    {" "}<button type="button" disabled={offline || pending} className="min-h-11 font-semibold underline disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={refresh}>{t("Повторити вручну", "Retry manually")}</button>
  </div>;
  if (!result || result.recommended_budget_seconds === null) return freshness ? <div className="rounded-xl border border-stone-200 bg-white p-3">{freshness}</div> : null;


  const measured = result.status === "observed_pace";
  return (
    <section className="rounded-2xl border border-indigo-200 bg-indigo-50/70 p-4 sm:p-5">
      <p className="text-xs font-semibold text-indigo-800">{t("Порада щодо тривалості", "Suggested review budget")}</p>
      <h2 className="mt-1 text-xl font-bold text-stone-900">
        {result.recommended_budget_seconds / 60} {t("хв", "min")}
      </h2>
      {freshness}
      {measured && result.median_independent_seconds !== null && result.estimated_due_workload_seconds !== null ? (
        <>
          <p className="mt-2 text-sm text-stone-700">
            {t(
              `За ${result.sample_count} перевіреними самостійними спробами медіанний активний час відповіді — ${result.median_independent_seconds} с. Зараз до повторення: ${result.due_count}.`,
              `Across ${result.sample_count} verified independent answers, the median active answer time is ${result.median_independent_seconds}s. Due now: ${result.due_count}.`
            )}
          </p>
          <p className="mt-1 text-sm text-stone-700">
            {t(
              `Приблизне навантаження на прострочені цілі — ${Math.ceil(result.estimated_due_workload_seconds / 60)} хв, із резервом на підсумок. Нові завдання не враховано.`,
              `Estimated workload for due objectives: ${Math.ceil(result.estimated_due_workload_seconds / 60)} min, including the feedback reserve. New objectives are not included.`
            )}
          </p>
        </>
      ) : (
        <p className="mt-2 text-sm text-stone-700">
          {result.status === "new_material"
            ? t("Зараз немає прострочених цілей; 10 хв — короткий старт для нового матеріалу, не персональна оцінка темпу.", "No objectives are due; 10 min is a short default for new material, not a personal pace estimate.")
            : t(
              `Лише ${result.sample_count} із щонайменше ${result.minimum_samples} потрібних спроб. 10 хв — типовий старт, а не персональна оцінка темпу.`,
              `Only ${result.sample_count} of at least ${result.minimum_samples} required attempts. 10 min is a default, not a personal pace estimate.`
            )}
        </p>
      )}
      <p className="mt-2 text-xs text-stone-600">
        {t("Це рекомендація, не прогноз тривалості чи гарантія охоплення. Оберіть 10 або 15 хв нижче; план і оцінки не змінюються.", "This is a suggestion, not a time prediction or coverage guarantee. Choose 10 or 15 minutes below; schedules and grades are unchanged.")}
      </p>
    </section>
  );
}
