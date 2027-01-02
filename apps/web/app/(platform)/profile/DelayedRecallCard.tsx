"use client";

import { isProfileOffline, useProfileOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import { useCallback, useEffect, useRef, useState } from "react";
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
  const offline = useProfileOffline();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [needsRefresh, setNeedsRefresh] = useState(false);
  useEffect(() => { if (offline) setNeedsRefresh(true); }, [offline]);
  const [data, setData] = useState<Recall | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "unavailable" | "error">("loading");
  const [reload, setReload] = useState(0);
  const recallHeading = useRef<HTMLHeadingElement>(null);
  const retryFocus = useRef<Element | null>(null);
  const refresh = useCallback(() => {
    if (isProfileOffline()) return;
    retryFocus.current = document.activeElement;
    setReload(n => n + 1);
  }, []);
  useEffect(() => {
    if (state === "loading" || !retryFocus.current) return;
    const source = retryFocus.current;
    retryFocus.current = null;
    if (document.activeElement === source || document.activeElement === document.body) recallHeading.current?.focus();
  }, [state]);

  useEffect(() => {
    let active = true;
    if (isProfileOffline()) { setState("error"); return; }
    setState("loading");
    api.getDelayedRecall().then(result => {
      if (!active) return;
      if (result.kind !== "observed_delayed_recall" || result.unit !== "independent_daily_attempts_after_success" || !Array.isArray(result.windows)) {
        setState("error");
        return;
      }
      setData(result);
      setNeedsRefresh(isProfileOffline());
      setState("ready");
    }).catch(error => {
      if (active) setState(error instanceof ApiError && error.status === 404 ? "unavailable" : "error");
    });
    return () => { active = false; };
  }, [reload]);

  return (
    <Card className="min-w-0 space-y-4 p-3 sm:p-5">
      <h2 ref={recallHeading} tabIndex={-1} className="text-xl font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Що залишається в пам’яті", "What remains in memory")}</h2>
      <p className="text-sm text-stone-600">{t("Твої самостійні перевірені відповіді в щоденному повторенні після попередньої правильної спроби та перерви.", "Your independently verified daily review answers after a previous correct attempt and a gap.")}</p>
      <div role="status">
        {state === "loading" ? <p className="text-sm text-stone-500">{t("Завантажуємо спостереження…", "Loading observations…")}</p> :
          state === "unavailable" ? <p className="text-sm text-stone-600">{t("Відкладене повторення недоступне в поточному режимі. Це не нульова точність.", "Delayed recall is unavailable in the current mode. This is not zero accuracy.")}</p> :
          state === "error" ? <p className="text-sm text-rose-800">{t("Не вдалося отримати спостереження.", "Could not load observations.")} <button type="button" className="min-h-11 underline focus-visible:ring-2 focus-visible:ring-rose-700" disabled={offline} onClick={refresh}>{t("Повторити", "Retry")}</button></p> : null}
        {data && (state !== "ready" || offline || needsRefresh) && <p className="mb-2 text-xs text-amber-900">{t("Попередні завантажені спостереження; свіжість не підтверджено.", "Previously loaded observations; freshness is not confirmed.")}</p>}
        {data && <div className="grid min-w-0 gap-3 sm:grid-cols-2">
            {windows.map(window => {
              const row = data?.windows.find(item => item.min_gap_days === window.min && item.max_gap_days_exclusive === window.max);
              return <div key={window.min} className="min-w-0 rounded-xl border border-stone-200 bg-stone-50 p-3 sm:p-4">
                <p className="text-xs font-bold uppercase tracking-wide text-stone-600">{t(window.label, window.en)}</p>
                {!row ? <p className="mt-3 font-semibold text-stone-800">{t("Дані для періоду недоступні", "No data available for this window")}</p> : row.sample_count === 0 ? <>
                  <p className="mt-3 font-semibold text-stone-800">{t("Ще немає спостережень", "No observations yet")}</p>
                  <p className="mt-1 text-xs text-stone-500">{t("0 перевірених спроб після такої перерви", "0 verified attempts after this gap")}</p>
                </> : <>
                  <p className="mt-3 break-words text-2xl sm:text-3xl font-bold text-indigo-900">{row.correct_percent === null ? t("Немає оцінки", "No estimate") : `${row.correct_percent}%`}</p>
                  <p className="mt-1 text-xs text-stone-600">{row.correct} {t("правильних із", "correct out of")} {row.sample_count} {t("спроб", "attempts")}</p>
                  <dl className="mt-3 grid gap-1 text-sm text-stone-700">
                    <div className="flex flex-wrap justify-between gap-1"><dt>{t("Правильно", "Correct")}</dt><dd>{row.correct}</dd></div>
                    <div className="flex flex-wrap justify-between gap-1"><dt>{t("Частково", "Partial")}</dt><dd>{row.partial}</dd></div>
                    <div className="flex flex-wrap justify-between gap-1"><dt>{t("Неправильно", "Incorrect")}</dt><dd>{row.incorrect}</dd></div>
                  </dl>
                </>}
              </div>;
            })}
          </div>}
      </div>
      {data && state !== "error" && <button type="button" disabled={offline || state === "loading"} onClick={refresh} className="min-h-11 text-sm font-semibold text-indigo-700 underline disabled:opacity-50">{t("Оновити спостереження", "Refresh observations")}</button>}
      <p className="text-xs leading-relaxed text-stone-500">{t("Перерва рахується від попереднього зафіксованого зворотного зв’язку або контакту із завданням. Практика поза платформою невідома. Це опис твоїх спроб, а не контрольований пілот, оцінка засвоєння чи готовності до роботи.", "The gap is measured from the previous logged feedback or exposure. Practice outside the platform is unknown. These describe your attempts, not a controlled pilot, mastery rating or job-readiness estimate.")}</p>
      <Link href="/reviews" className="inline-flex min-h-11 max-w-full items-center text-sm font-semibold text-indigo-700 hover:underline focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Пройти наступне повторення →", "Do the next review →")}</Link>
    </Card>
  );
}
