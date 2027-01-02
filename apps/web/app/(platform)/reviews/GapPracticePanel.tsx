"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { isBrowserOffline } from "@/components/review/connection";
import { api } from "@/lib/api";
import { GapSelfCheck } from "./GapSelfCheck";

type Result = Awaited<ReturnType<typeof api.gapPracticeRecommendations>>;

export function GapPracticePanel({ busy, offline = false, hasActivePractice, hasActiveReview, onStart, onResume }: {
  busy: boolean;
  offline?: boolean;
  hasActivePractice: boolean;
  hasActiveReview: boolean;
  onStart: (objectiveId: string) => Promise<void>;
  onResume: () => Promise<void>;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [result, setResult] = React.useState<Result | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [revision, setRevision] = React.useState(0);

  React.useEffect(() => {
    let current = true;
    if (isBrowserOffline()) { setFailed(true); return; }
    api.gapPracticeRecommendations().then((data) => {
      if (current) setResult(data);
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [revision]);

  if (result?.status === "retention_disabled") return null;

  return (
    <section className="rounded-2xl border border-indigo-200 bg-indigo-50/50 p-5 sm:p-6">
      <h2 className="text-xl font-bold text-stone-900">{t("Перевір свій слабкий момент на новому прикладі", "Check a weak spot on a new example")}</h2>
      <p className="mt-2 text-sm text-stone-700">
        {t("Як і під час рев’ю коду від AI, не покладайся на здогад: перевір прогноз, припущення або крайовий випадок.", "As in AI code review, do not rely on guesses: test a prediction, assumption or edge case.")}
        {t("Підбір спирається лише на самостійні перевірені відповіді.", "Recommendations use independently verified answers only.")}
      </p>
      {hasActivePractice && (
        <div className="mt-4 rounded-xl border border-indigo-200 bg-white p-4">
          <p className="text-sm">{t("У вас уже є незавершена практика. Спершу продовжіть її; нова не відкриється поверх поточної.", "You have unfinished practice. Resume it first; a new session will not replace it.")}</p>
          <button type="button" disabled={busy} onClick={() => void onResume()}
            className="mt-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            {t("Продовжити поточну практику", "Resume current practice")}
          </button>
        </div>
      )}
      {failed ? (
        <p role="status" className="mt-4 text-sm text-stone-700">
          {t("Підбір тимчасово недоступний. Звичайне повторення працює окремо.", "Recommendations temporarily unavailable. Regular review works separately.")}
          <button type="button" disabled={offline} className="ml-2 font-semibold text-indigo-800 underline disabled:opacity-50" onClick={() => {
            if (isBrowserOffline()) return;
            setFailed(false); setRevision((value) => value + 1);
          }}>{t("Повторити", "Retry")}</button>
        </p>
      ) : !result ? (
        <p role="status" className="mt-4 text-sm text-stone-700">{t("Перевіряємо доступні нові приклади…", "Checking for available new examples…")}</p>
      ) : result.recommendations.length === 0 ? (
        <p className="mt-4 text-sm text-stone-700">
          {result.status === "no_observed_gap"
            ? t("У доступній вибірці немає помічених помилок; це не доводить повне засвоєння.", "No errors observed in the available sample; this does not prove mastery.")
            : result.status === "no_fresh_eligible_practice"
              ? t("Прогалини помічено, але зараз немає нових доступних авторських прикладів.", "Gaps observed, but no fresh authored examples are currently available.")
              : t("Поки недостатньо перевірених самостійних відповідей для підбору.", "Not enough independently verified answers for recommendations yet.")}
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {result.recommendations.map((item, index) => (
            <li key={item.objective_id} className="rounded-xl border border-indigo-100 bg-white p-4">
              <p className="text-xs font-semibold text-indigo-700">{t("Пріоритет", "Priority")} {index + 1} · ~{Math.max(1, Math.ceil(item.estimated_seconds / 60))} {t("хв", "min")}</p>
              <h3 className="mt-1 font-semibold text-stone-900">{item.skill}</h3>
              <p className="mt-1 text-sm text-stone-700">
                {Math.round(item.independent_accuracy * 100)}% {t("правильних із", "correct out of")} {item.independent_attempts} {t("перевірених самостійних спроб.", "verified independent attempts.")}
                {t("Це спостережувана вибірка, а не оцінка засвоєння.", "An observed sample, not a mastery rating.")}
              </p>
              {!hasActivePractice && (
                <button type="button" disabled={busy} onClick={() => void onStart(item.objective_id)}
                  className="mt-3 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  {t("Практика цієї навички", "Practise this skill")}
                </button>
              )}
              {!hasActivePractice && !hasActiveReview && <GapSelfCheck key={locale} objectiveId={item.objective_id} disabled={busy || offline} />}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-xs text-stone-600">
        {t("Сервер добирає доступний новий приклад під час запуску; активну практику в іншій вкладці буде відновлено.", "The server selects a fresh available example when you start; active practice in another tab will resume.")}
      </p>
    </section>
  );
}
