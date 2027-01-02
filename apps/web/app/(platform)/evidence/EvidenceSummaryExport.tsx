"use client";

import * as React from "react";

type Evidence = {
  title: string;
  current_content_revision: number;
  independent_attempts: number;
  independent_correct: number;
  independent_accuracy: number | null;
  average_seconds: number | null;
  assisted_attempts: number;
  assisted_correct: number;
  transfer_correct: number;
  delayed_correct: number;
};

function makeSummary(evidence: Evidence, english: boolean) {
  const t = (en: string, uk: string) => english ? en : uk;
  return [
    t("Observed learning evidence — one objective", "Спостережувані навчальні докази — одна ціль"),
    t("Objective (original course language): ", "Ціль (мовою оригіналу): ") + evidence.title,
    t("Current authored revision: ", "Поточна авторська редакція: ") + evidence.current_content_revision,
    t("Historical observations may concern earlier revisions; not proof of current mastery or certification.", "Історичні спостереження можуть стосуватися попередніх редакцій; це не доказ поточного засвоєння чи сертифікація."),
    t("Independent verified correct / attempts: ", "Самостійні перевірені правильні / спроби: ") + `${evidence.independent_correct} / ${evidence.independent_attempts}`,
    t("Observed independent accuracy (rounded): ", "Спостережувана самостійна точність (округлена): ") + (evidence.independent_accuracy === null ? t("no sample", "немає вибірки") : `${Math.round(evidence.independent_accuracy * 100)}%`),
    t("Assisted correct / attempts: ", "Правильні з допомогою / спроби: ") + `${evidence.assisted_correct} / ${evidence.assisted_attempts}`,
    t("Transfer successes: ", "Успішні переноси: ") + evidence.transfer_correct + t(" — correct independent answer on a fresh authored practice variant after verified success.", " — правильна самостійна відповідь на новий авторський варіант практики після перевіреного успіху."),
    t("Delayed recall successes: ", "Успішні відкладені відтворення: ") + evidence.delayed_correct + t(" — correct daily review answer at least 24h after verified success.", " — правильна відповідь у плановому повторенні щонайменше через 24 год після перевіреного успіху."),
    t("Average independent response time: ", "Середній час самостійної відповіді: ") + (evidence.average_seconds === null ? t("no sample", "немає вибірки") : `${evidence.average_seconds} ${t("s", "с")}`) + t(" (not an ability rating).", " (не оцінка здібностей)."),
    t("Transfer and delayed counts are observed successes, not rates; categories may overlap. This is one loaded objective, not an account-wide report.", "Переноси й відкладені відповіді — кількість спостережуваних успіхів, не частки; категорії можуть перетинатися. Це одна завантажена ціль, а не звіт за всім акаунтом."),
  ].join("\n\n");
}

export type EvidenceSummaryPreview = { draft: string; snapshot: string };

export function EvidenceSummaryExport({ evidence, english, freshnessUnconfirmed, preview, onPreviewChange }: {
  evidence: Evidence;
  english: boolean;
  freshnessUnconfirmed: boolean;
  preview: EvidenceSummaryPreview | null;
  onPreviewChange: (preview: EvidenceSummaryPreview | null) => void;
}) {
  const t = (en: string, uk: string) => english ? en : uk;
  const original = makeSummary(evidence, english);
  const draft = preview?.draft ?? null;
  const snapshot = preview?.snapshot ?? null;
  const [status, setStatus] = React.useState<"idle" | "copied" | "manual">("idle");
  const field = React.useRef<HTMLTextAreaElement>(null);
  const copyField = React.useRef<HTMLTextAreaElement>(null);
  const revision = React.useRef(0);
  const stale = snapshot !== null && snapshot !== original;
  const edited = draft !== null && draft !== snapshot;
  const copyText = freshnessUnconfirmed && draft !== null ? t("Previously loaded snapshot — freshness unconfirmed.", "Раніше завантажений знімок — актуальність не підтверджено.") + "\n\n" + draft : draft;

  React.useEffect(() => {
    revision.current += 1;
    setStatus("idle");
  }, [freshnessUnconfirmed]);

  function openPreview() {
    revision.current += 1;
    onPreviewChange({ draft: original, snapshot: original }); setStatus("idle");
  }
  function closePreview() {
    revision.current += 1;
    onPreviewChange(null); setStatus("idle");
  }
  async function copy() {
    if (draft === null || stale) return;
    const currentRevision = revision.current;
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(copyText ?? draft);
      if (revision.current === currentRevision) setStatus("copied");
    } catch {
      if (revision.current !== currentRevision) return;
      setStatus("manual");
      const target = freshnessUnconfirmed ? copyField.current : field.current;
      target?.focus(); target?.select();
    }
  }

  return <div className="mt-3 border-t border-stone-100 pt-3">
    {draft === null ? <button type="button" onClick={openPreview}
      className="min-h-11 rounded-lg border border-indigo-300 px-3 py-2 text-sm font-semibold text-indigo-800 focus-visible:ring-2 focus-visible:ring-indigo-500">
      {t("Preview evidence summary", "Переглянути підсумок доказів")}
    </button> : <div className="space-y-2">
      <p className="text-sm text-stone-600">{t("One loaded objective only. No search text, objective IDs, raw answers, or account identifiers included by default. This is editable text, not a certificate.", "Лише одна завантажена ціль. Пошук, коди цілей, сирі відповіді та ідентифікатори акаунта за замовчуванням не включено. Це редагований текст, не сертифікат.")}</p>
      <label className="block text-sm font-medium text-stone-900">
        {t("Preview / edit before copying", "Перегляд / редагування перед копіюванням")}
        <textarea ref={field} value={draft} onChange={event => {
          revision.current += 1; onPreviewChange({ draft: event.target.value, snapshot: snapshot ?? original }); setStatus("idle");
        }} rows={10} className="mt-1 block w-full min-w-0 rounded-lg border border-stone-300 p-3 text-sm font-normal focus-visible:ring-2 focus-visible:ring-indigo-500" />
      </label>
      {edited && <p className="text-xs text-amber-800">{t("Edited by you; the text may differ from the loaded evidence.", "Відредаговано вами; текст може відрізнятися від завантажених доказів.")}</p>}
      {stale && <p role="status" className="text-xs text-amber-800">{t("Loaded evidence or language changed. Refresh the preview before copying; this replaces edits.", "Завантажені докази або мова змінилися. Оновіть перегляд перед копіюванням; це замінить редагування.")}</p>}
      {freshnessUnconfirmed && <label className="block text-xs font-medium text-amber-800">
        {t("Copy preview includes a freshness warning.", "Перегляд копіювання містить попередження про актуальність.")}
        <textarea ref={copyField} readOnly value={copyText ?? ""} rows={5} className="mt-1 block w-full rounded-lg border border-amber-300 bg-amber-50 p-2 text-xs text-stone-900" />
      </label>}
      <div className="flex flex-wrap gap-2">
        <button type="button" disabled={stale || !draft.trim()} onClick={() => void copy()}
          className="min-h-11 rounded-lg bg-indigo-700 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">
          {t("Copy summary", "Копіювати підсумок")}
        </button>
        <button type="button" onClick={openPreview} className="min-h-11 px-2 text-sm text-indigo-700 underline">{t("Reset to loaded evidence", "Відновити завантажені докази")}</button>
        <button type="button" onClick={closePreview} className="min-h-11 px-2 text-sm text-stone-700 underline">{t("Discard preview", "Видалити перегляд")}</button>
      </div>
      <p role="status" className="text-xs text-stone-600">{status === "copied" && !stale ? t("Copied.", "Скопійовано.") : status === "manual" ? t("Clipboard unavailable. Select and copy manually.", "Буфер недоступний. Виділіть та скопіюйте вручну.") : ""}</p>
      <p className="text-xs text-stone-600">{t("Nothing is sent or saved automatically. Filters keep your preview while this page is open. Discarding the preview or leaving the page clears it.", "Нічого не надсилається й не зберігається автоматично. Фільтри зберігають перегляд, доки ця сторінка відкрита. Видалення перегляду або вихід зі сторінки очищає його.")}</p>
    </div>}
  </div>;
}
