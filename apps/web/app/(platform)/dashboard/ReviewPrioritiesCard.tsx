"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { api, type ReviewPriorities } from "@/lib/api";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { useTranslation } from "@/lib/i18n";
import { Card } from "@/components/ui/Card";
import { isDashboardOffline } from "./connection";

type Result = { epoch: number; data: ReviewPriorities };
export function ReviewPrioritiesCard({ offline }: { offline: boolean }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const epoch = useAuthStore(state => state.sessionEpoch);
  const [result, setResult] = useState<Result | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const active = useRef(true);
  const inFlight = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const load = async () => {
    if (inFlight.current || isDashboardOffline() || !isCurrentAuthSession(epoch)) return;
    inFlight.current = true;
    setBusy(true); setFailed(false); setResult(null);
    try {
      const data = await api.reviewPriorities();
      if (active.current && isCurrentAuthSession(epoch)) setResult({ epoch, data });
    } catch {
      if (active.current && isCurrentAuthSession(epoch)) setFailed(true);
    } finally {
      inFlight.current = false;
      if (active.current && isCurrentAuthSession(epoch)) setBusy(false);
    }
  };
  const data = result?.epoch === epoch ? result.data : null;
  const checklist = {
    revisit_criterion: t("Поверніться до цього критерію в уроці.", "Revisit this criterion in the lesson."),
    predict_new_case: t("Перед перевіркою передбачте результат нового прикладу.", "Predict the result of a new case before checking it."),
    verify_prediction: t("Перевірте передбачення та запишіть, де воно відрізняється.", "Verify the prediction and record any difference."),
  };
  const fmt = (value: string) => {
    const date = new Date(value);
    return Number.isFinite(date.getTime()) ? date.toLocaleDateString(locale === "en" ? "en" : "uk") : t("Невідома дата", "Unknown date");
  };
  return <Card className="min-w-0 space-y-3 rounded-lg border-border bg-surface-raised p-4 sm:p-5">
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-xl font-bold text-stone-900">{t("Що перевірити наступним?", "What should you verify next?")}</h2>
        <p className="mt-1 text-sm text-stone-600">{t("Пріоритети повторення на основі ваших записаних самостійних перевірених відповідей, а не самооцінки.", "Review priorities based on your recorded independent verified answers, not self-ratings.")}</p>
      </div>
      <button type="button" disabled={busy || offline} onClick={()=>void load()} className="min-h-11 max-w-full rounded-md border border-control-border px-3 py-2 text-sm font-semibold text-primary-ink hover:bg-surface-alt disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-primary-focus">{busy ? t("Завантаження…", "Loading…") : data ? t("Оновити пріоритети", "Refresh priorities") : t("Знайти пріоритети", "Find priorities")}</button>
    </div>
    {offline && <p role="status" className="text-sm text-amber-800">{t("Немає з’єднання. Попередні результати можуть бути застарілими; оновіть після відновлення мережі.", "Offline. Any previous results may be stale; refresh after reconnecting.")}</p>}
    {busy && <p role="status" className="text-sm text-stone-600">{t("Шукаємо недавні придатні спостереження…", "Looking for recent eligible observations…")}</p>}
    {failed && <p role="alert" className="text-sm text-rose-800">{t("Не вдалося отримати пріоритети. Це не означає, що немає прогалин. Спробуйте ще раз.", "Could not load priorities. That does not mean there are no gaps. Try again.")}</p>}
    {!data && !busy && !failed && !offline && <p className="text-sm text-stone-500">{t("Натисніть «Знайти пріоритети», щоб отримати обмежену вибірку. Без автоматичних викликів AI.", "Choose Find priorities to retrieve a bounded sample. No automatic AI calls.")}</p>}
    {data?.status === "retention_disabled" && <p className="text-sm text-stone-600">{t("Перевірені повторення вимкнені в цій версії.", "Verified review is disabled in this version.")}</p>}
    {data && data.status !== "retention_disabled" && <>
      <p className="text-sm text-stone-700">{t("Вибірка:", "Sample:")} {data.sample_attempts} / {data.limits.max_attempts} {t("недавніх придатних спроб;", "recent eligible attempts;")} {data.observed_criteria} {t("спостережених критеріїв.", "observed criteria.")} {t("Відсутні спостереження не є невдачами. Ця вибірка не вимірює майстерність чи готовність до роботи.", "Missing observations are not failures. This sample does not measure mastery or job readiness.")}</p>
      {data.status === "no_evidence" && <p className="rounded-lg bg-stone-50 p-3 text-sm text-stone-700">{t("Ще немає придатних спостережень за критеріями. Спробуйте самостійне повторення.", "There are no eligible criterion observations yet. Try independent review.")}</p>}
      {data.status === "no_observed_unmet_criteria" && <p className="rounded-lg bg-stone-50 p-3 text-sm text-stone-700">{t("У цій обмеженій вибірці немає останніх частково виконаних або пропущених критеріїв. Це не доказ повного розуміння.", "No latest partial or missed criteria were observed in this bounded sample. This does not prove full understanding.")}</p>}
      {data.status === "recommended" && <>
        <p className="text-sm font-semibold text-stone-700">{t("Показано", "Showing")} {data.priorities.length} {t("з", "of")} {data.priority_count} {t("пріоритетів.", "priorities.")}</p>
        <ul className="min-w-0 space-y-3">
          {data.priorities.map(item=><li key={JSON.stringify([item.objective_id,item.item_id,item.item_version,item.criterion_id])} className="min-w-0 rounded-xl border border-stone-200 bg-stone-50 p-3 space-y-2 [overflow-wrap:anywhere]">
            <p className="text-sm font-semibold text-stone-900">{item.objective_title}</p>
            <p className="text-sm text-stone-700">{item.criterion_description}</p>
            {locale==="en"&&<p className="text-xs text-stone-500">Authored text in original language.</p>}
            <p className="text-xs text-stone-700">{t("Останнє спостереження:", "Latest observation:")} <strong>{item.latest_status==="missed"?t("пропущено","missed"):t("частково","partial")}</strong> · {fmt(item.latest_submitted_at)}</p>
            <p className="text-xs text-stone-600">{item.observations} {t("спостережень:", "observations:")} {item.met} {t("виконано,", "met,")} {item.partial} {t("частково,", "partial,")} {item.missed} {t("пропущено.", "missed.")}</p>
            <ol className="list-decimal space-y-1 pl-5 text-sm text-stone-700">{item.checklist.map(step=><li key={step}>{checklist[step]}</li>)}</ol>
            <Link href={"/lessons/"+encodeURIComponent(item.lesson_id)} className="inline-block min-h-11 content-center text-sm font-semibold text-indigo-700 underline">{t("Перейти до уроку", "Revisit lesson")}</Link>
          </li>)}
        </ul>
      </>}
      <Link href="/reviews" className="inline-flex min-h-11 items-center rounded-lg border border-indigo-200 px-4 text-sm font-semibold text-indigo-700">{t("Перейти до повторень", "Open reviews")}</Link>
    </>}
  </Card>;
}
