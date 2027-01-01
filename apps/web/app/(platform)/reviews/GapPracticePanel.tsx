"use client";

import * as React from "react";
import { api } from "@/lib/api";

type Result = Awaited<ReturnType<typeof api.gapPracticeRecommendations>>;

export function GapPracticePanel({ busy, hasActivePractice, onStart, onResume }: {
  busy: boolean;
  hasActivePractice: boolean;
  onStart: (objectiveId: string) => Promise<void>;
  onResume: () => Promise<void>;
}) {
  const [result, setResult] = React.useState<Result | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [revision, setRevision] = React.useState(0);

  React.useEffect(() => {
    let current = true;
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
      <h2 className="text-xl font-bold text-stone-900">Перевір свій слабкий момент на новому прикладі</h2>
      <p className="mt-2 text-sm text-stone-700">
        Як і під час рев’ю коду від AI, не покладайся на здогад: перевір прогноз, припущення або крайовий випадок.
        Підбір спирається лише на самостійні перевірені відповіді.
      </p>
      {hasActivePractice && (
        <div className="mt-4 rounded-xl border border-indigo-200 bg-white p-4">
          <p className="text-sm">У вас уже є незавершена практика. Спершу продовжіть її; нова не відкриється поверх поточної.</p>
          <button type="button" disabled={busy} onClick={() => void onResume()}
            className="mt-2 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
            Продовжити поточну практику
          </button>
        </div>
      )}
      {failed ? (
        <p role="status" className="mt-4 text-sm text-stone-700">
          Підбір тимчасово недоступний. Звичайне повторення працює окремо.
          <button type="button" className="ml-2 font-semibold text-indigo-800 underline" onClick={() => {
            setFailed(false); setRevision((value) => value + 1);
          }}>Повторити</button>
        </p>
      ) : !result ? (
        <p role="status" className="mt-4 text-sm text-stone-700">Перевіряємо доступні нові приклади…</p>
      ) : result.recommendations.length === 0 ? (
        <p className="mt-4 text-sm text-stone-700">
          {result.status === "no_observed_gap"
            ? "У доступній вибірці немає помічених помилок; це не доводить повне засвоєння."
            : result.status === "no_fresh_eligible_practice"
              ? "Прогалини помічено, але зараз немає нових доступних авторських прикладів."
              : "Поки недостатньо перевірених самостійних відповідей для підбору."}
        </p>
      ) : (
        <ol className="mt-4 space-y-3">
          {result.recommendations.map((item, index) => (
            <li key={item.objective_id} className="rounded-xl border border-indigo-100 bg-white p-4">
              <p className="text-xs font-semibold text-indigo-700">Пріоритет {index + 1} · ~{Math.max(1, Math.ceil(item.estimated_seconds / 60))} хв</p>
              <h3 className="mt-1 font-semibold text-stone-900">{item.skill}</h3>
              <p className="mt-1 text-sm text-stone-700">
                {Math.round(item.independent_accuracy * 100)}% правильних із {item.independent_attempts} перевірених самостійних спроб.
                Це спостережувана вибірка, а не оцінка засвоєння.
              </p>
              {!hasActivePractice && (
                <button type="button" disabled={busy} onClick={() => void onStart(item.objective_id)}
                  className="mt-3 rounded-lg bg-indigo-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50">
                  Практика цієї навички
                </button>
              )}
            </li>
          ))}
        </ol>
      )}
      <p className="mt-3 text-xs text-stone-600">
        Сервер добирає доступний новий приклад під час запуску; активну практику в іншій вкладці буде відновлено.
      </p>
    </section>
  );
}
