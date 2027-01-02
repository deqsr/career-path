"use client";

import { useLayoutEffect, useState } from "react";
import { useTranslation } from "@/lib/i18n";
import { isCurrentAuthSession } from "@/lib/store";
import { findNoteSourceMatches, NOTE_QUERY_LIMIT, type NoteSourceSearch } from "./noteSourceSearch";

export function NoteSourceFinder({ source, scope, sessionEpoch }: {
  source?: string; scope: string; sessionEpoch: number;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [query, setQuery] = useState("");
  const [result, setResult] = useState<{ source: string; scope: string; epoch: number; found: NoteSourceSearch } | null>(null);
  useLayoutEffect(() => { setQuery(""); setResult(null); }, [source, scope, sessionEpoch]);
  const visible = result && result.source === source && result.scope === scope && result.epoch === sessionEpoch ? result.found : null;

  if (source === undefined || !scope) return <p className="text-xs text-stone-500">{t("Збережіть нотатку, щоб шукати в підтвердженому джерелі.", "Save the note to search its confirmed source.")}</p>;
  if (!source.length) return <p className="text-xs text-stone-500">{t("У збереженій нотатці немає тексту.", "The saved note has no text to search.")}</p>;

  return <section className="space-y-2 rounded-xl border border-stone-200 p-3">
    <h3 className="font-semibold text-stone-900">{t("Знайти фрагмент джерела", "Find source evidence")}</h3>
    <p className="text-xs text-stone-600">{t("Порівняйте питання, еталон і критерії з точним текстом збереженої нотатки. Збіг не доводить правильність. Локальний пошук без AI; до 80 000 символів, 10 збігів.", "Compare the question, reference and criteria with exact saved-note text. A match does not prove correctness. Local search, no AI: up to 80,000 characters and 10 matches.")}</p>
    <form className="flex flex-wrap items-end gap-2" onSubmit={event => {
      event.preventDefault();
      if (!isCurrentAuthSession(sessionEpoch) || !query.trim()) return;
      setResult({ source, scope, epoch: sessionEpoch, found: findNoteSourceMatches(source, query) });
    }}>
      <label className="min-w-0 flex-1 text-xs text-stone-700">
        {t("Точна фраза (без урахування регістру)", "Literal phrase (case-insensitive)")}
        <input type="search" value={query} maxLength={NOTE_QUERY_LIMIT} onChange={event => { setQuery(event.target.value); setResult(null); }}
          className="mt-1 min-h-11 w-full rounded-lg border border-stone-300 p-2 text-sm" />
      </label>
      <button type="submit" disabled={!query.trim()} className="min-h-11 rounded-lg bg-stone-900 px-3 py-2 text-sm font-semibold text-white disabled:opacity-50">{t("Знайти", "Find")}</button>
    </form>
    {visible && <div className="space-y-2">
      <p role="status" className="text-xs text-stone-700">
        {visible.matches.length ? t(`Показано збігів: ${visible.matches.length}.`, `Matches shown: ${visible.matches.length}.`) : t("Буквальних збігів у перевіреному фрагменті немає.", "No literal matches in the searched portion.")}
        {visible.more && t(" Є додаткові збіги.", " More matches exist.")}
        {visible.sourceTruncated && t(" Перевірено перші 80 000 символів.", " Only the first 80,000 characters were searched.")}
      </p>
      {visible.matches.map((item, index) => <div key={index} className="rounded-lg bg-stone-50 p-2">
        <p className="text-xs font-semibold text-stone-600">{t(`Рядок ${item.line}`, `Line ${item.line}`)}</p>
        <p className="whitespace-pre-wrap break-words text-xs text-stone-900">{item.clippedBefore ? "…" : ""}{item.before}<mark className="bg-amber-200 text-stone-950">{item.match}</mark>{item.after}{item.clippedAfter ? "…" : ""}</p>
      </div>)}
    </div>}
  </section>;
}
