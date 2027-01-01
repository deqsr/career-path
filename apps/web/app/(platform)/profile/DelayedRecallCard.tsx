"use client";

import { useTranslation } from "@/lib/i18n";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Card } from "@/components/ui/Card";
import { api, ApiError } from "@/lib/api";

type Recall = Awaited<ReturnType<typeof api.getDelayedRecall>>;
const windows = [
  { min: 7, max: 21, label: "7–20 днів", en: "7–20 days" },
  { min: 21, max: null, label: "21 день і більше", en: "21+ days" },
] as const;

export function DelayedRecallCard() {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [data, setData] = useState<Recall | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable" | "error">("loading");
  const [reload, setReload] = useState(0);
  const refresh = useCallback(() => setReload(n => n + 1), []);

  useEffect(() => {
    let active = true;
    setState("loading");
    setData(null);
    api.getDelayedRecall().then(result => {
      if (!active) return;
      if (result.kind !== "observed_delayed_recall" || result.unit !== "independent_daily_attempts_after_success" || !Array.isArray(result.windows)) {
        setState("error");
        return;
      }
      setData(result);
      setState("ready");
    }).catch(error => {
      if (active) setState(error instanceof ApiError && error.status === 404 ? "unavailable" : "error");
    });
    return () => { active = false; };
  }, [reload]);

  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-xl font-semibold">{t("Що залишається в пам’яті", "What remains in memory")}</h2>
      <p className="text-sm text-stone-600">{t("Твої самостійні перевірені відповіді в щоденному повторенні після попередньої правильної спроби та перерви.", "Your independently verified daily review answers after a previous correct attempt and a gap.")}</p>
      <div aria-live="polite">
        {state === "loading" ? <p className="text-sm text-stone-500">{t("Завантажуємо спостереження…", "Loading observations…")}</p> :
          state === "unavailable" ? <p className="text-sm text-stone-600">{t("Відкладене повторення недоступне в поточному режимі. Це не нульова точність.", "Delayed recall is unavailable in the current mode. This is not zero accuracy.")}</p> :
          state === "error" ? <p role="alert" className="text-sm text-rose-800">{t("Не вдалося отримати спостереження.", "Could not load observations.")} <button className="underline" onClick={refresh}>{t("Повторити", "Retry")}</button></p> :
          <div className="grid gap-3 sm:grid-cols-2">
            {windows.map(window => {
              const row = data?.windows.find(item => item.min_gap_days === window.min && item.max_gap_days_exclusive === window.max);
              return <div key={window.min} className="rounded-xl border border-stone-200 bg-stone-50 p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-stone-600">{t(window.label, window.en)}</p>
                {!row ? <p className="mt-3 font-semibold text-stone-800">{t("Дані для періоду недоступні", "No data available for this window")}</p> : row.sample_count === 0 ? <>
                  <p className="mt-3 font-semibold text-stone-800">{t("Ще немає спостережень", "No observations yet")}</p>
                  <p className="mt-1 text-xs text-stone-500">{t("0 перевірених спроб після такої перерви", "0 verified attempts after this gap")}</p>
                </> : <>
                  <p className="mt-3 text-3xl font-bold text-indigo-900">{row.correct_percent === null ? t("Немає оцінки", "No estimate") : `${row.correct_percent}%`}</p>
                  <p className="mt-1 text-xs text-stone-600">{row.correct} {t("правильних із", "correct out of")} {row.sample_count} {t("спроб", "attempts")}</p>
                  <dl className="mt-3 grid gap-1 text-sm text-stone-700">
                    <div className="flex justify-between"><dt>{t("Правильно", "Correct")}</dt><dd>{row.correct}</dd></div>
                    <div className="flex justify-between"><dt>{t("Частково", "Partial")}</dt><dd>{row.partial}</dd></div>
                    <div className="flex justify-between"><dt>{t("Неправильно", "Incorrect")}</dt><dd>{row.incorrect}</dd></div>
                  </dl>
                </>}
              </div>;
            })}
          </div>}
      </div>
      <p className="text-xs leading-relaxed text-stone-500">{t("Перерва рахується від попереднього зафіксованого зворотного зв’язку або контакту із завданням. Практика поза платформою невідома. Це опис твоїх спроб, а не контрольований пілот, оцінка засвоєння чи готовності до роботи.", "The gap is measured from the previous logged feedback or exposure. Practice outside the platform is unknown. These describe your attempts, not a controlled pilot, mastery rating or job-readiness estimate.")}</p>
      <Link href="/reviews" className="inline-flex text-sm font-semibold text-indigo-700 hover:underline">{t("Пройти наступне повторення →", "Do the next review →")}</Link>
    </Card>
  );
}
