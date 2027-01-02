"use client";

import { useRef, useState } from "react";

export type SelectedPracticeChoice = {
  objective_id: string;
  skill: string;
  estimated_seconds: number;
};

export function SelectedPracticeChooser({ choices, fresh, busy, hasActivePractice, locale, onStart }: {
  choices: SelectedPracticeChoice[];
  fresh: boolean;
  busy: boolean;
  hasActivePractice: boolean;
  locale: "en" | "uk";
  onStart: (orderedIds: string[]) => Promise<void>;
}) {
  const [selected, setSelected] = useState<string[]>([]);
  const [candidate, setCandidate] = useState("");
  const [starting, setStarting] = useState(false);
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const byId = new Map(choices.map(choice => [choice.objective_id, choice]));
  const remaining = [...byId.values()].filter(choice => !selected.includes(choice.objective_id));
  const allAvailable = selected.every(id => byId.has(id));
  const locked = busy || starting || hasActivePractice;
  const canStart = !locked && fresh && allAvailable && selected.length >= 2 && selected.length <= 5;

  function add() {
    if (locked || !fresh || !byId.has(candidate) || selected.includes(candidate) || selected.length >= 5) return;
    setSelected(ids => ids.includes(candidate) || ids.length >= 5 ? ids : [...ids, candidate]);
    setCandidate("");
  }

  function move(index: number, direction: -1 | 1) {
    if (locked || index + direction < 0 || index + direction >= selected.length) return;
    setSelected(ids => {
      const next = [...ids];
      [next[index], next[index + direction]] = [next[index + direction], next[index]];
      return next;
    });
  }

  async function start() {
    if (!canStart || inFlight.current) return;
    inFlight.current = true;
    setStarting(true); setFailed(false);
    try { await onStart([...selected]); }
    catch { setFailed(true); }
    finally { inFlight.current = false; setStarting(false); }
  }

  return <section className="mt-5 space-y-3 rounded-xl border border-indigo-100 bg-indigo-50/30 p-3">
    <h3 className="font-semibold">{t("Build a focused practice set", "Складіть цільовий набір практики")}</h3>
    <p className="text-sm text-stone-600">{t("Choose 2–5 distinct objectives in the order you want to practice. These are authored variants, not an assessment of mastery. The server rechecks every selected objective; if one is unavailable, no partial set starts.", "Оберіть 2–5 різних цілей у бажаному порядку практики. Це авторські варіанти, а не оцінка засвоєння. Сервер повторно перевірить кожну ціль; якщо одна недоступна, частковий набір не почнеться.")}</p>
    {hasActivePractice ? <p role="status" className="text-sm">{t("Resume your active practice before starting a new set.", "Продовжіть активну практику перед початком нового набору.")}</p> : <>
      {!fresh && <p role="status" className="text-sm text-amber-800">{t("Refresh available practice variants before adding or starting.", "Оновіть доступні варіанти перед додаванням або початком практики.")}</p>}
      <div className="flex min-w-0 flex-wrap items-end gap-2">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-sm font-medium">
          {t("Add an objective", "Додати ціль")}
          <select value={candidate} disabled={locked || !fresh || selected.length >= 5} onChange={event => setCandidate(event.target.value)} className="min-h-11 min-w-0 rounded-lg border border-stone-300 bg-white px-2">
            <option value="">{t("Choose an objective", "Оберіть ціль")}</option>
            {remaining.map(choice => <option key={choice.objective_id} value={choice.objective_id}>{choice.skill}</option>)}
          </select>
        </label>
        <button type="button" onClick={add} disabled={locked || !fresh || !byId.has(candidate) || selected.includes(candidate) || selected.length >= 5} className="min-h-11 rounded-lg border border-indigo-300 px-3 font-semibold text-indigo-800 disabled:opacity-50">{t("Add", "Додати")}</button>
      </div>
      <p className="text-xs text-stone-600" role="status">{selected.length} / 5 {t("objectives selected", "цілей обрано")}</p>
      {selected.length > 0 && <ol className="space-y-2">{selected.map((id, index) => <li key={id} className="min-w-0 rounded-lg bg-white p-3 text-sm">
        <p className="break-words font-medium">{index + 1}. {byId.get(id)?.skill ?? t("No longer available", "Більше недоступна")}</p>
        <div className="mt-1 flex flex-wrap gap-2">
          <button type="button" disabled={locked || index === 0} onClick={() => move(index, -1)} className="min-h-11 text-indigo-700 underline disabled:opacity-50" aria-label={t("Move objective up", "Перемістити ціль вище") + " " + (index + 1)}>{t("Up", "Вгору")}</button>
          <button type="button" disabled={locked || index === selected.length - 1} onClick={() => move(index, 1)} className="min-h-11 text-indigo-700 underline disabled:opacity-50" aria-label={t("Move objective down", "Перемістити ціль нижче") + " " + (index + 1)}>{t("Down", "Вниз")}</button>
          <button type="button" disabled={locked} onClick={() => setSelected(ids => ids.filter(value => value !== id))} className="min-h-11 text-stone-600 underline disabled:opacity-50" aria-label={t("Remove objective", "Видалити ціль") + " " + (index + 1)}>{t("Remove", "Видалити")}</button>
        </div>
      </li>)}</ol>}
      {!allAvailable && <p role="status" className="text-sm text-amber-800">{t("Remove unavailable objectives or refresh the preview before starting.", "Видаліть недоступні цілі або оновіть перегляд перед початком.")}</p>}
      {selected.length > 0 && allAvailable && <p className="text-xs text-stone-600">{t("Combined authored item-time estimate (excludes review overhead):", "Сумарна оцінка часу авторських завдань (без додаткового часу повторення):")} {selected.reduce((sum, id) => sum + (byId.get(id)?.estimated_seconds ?? 0), 0)} {t("s", "с")}</p>}
      {failed && <p role="alert" className="text-sm text-amber-800">{t("Could not confirm start. Refresh before trying again.", "Не вдалося підтвердити початок. Оновіть дані перед повторною спробою.")}</p>}
      <button type="button" disabled={!canStart} onClick={() => void start()} className="min-h-11 rounded-lg bg-indigo-700 px-4 text-sm font-semibold text-white disabled:opacity-50">{starting ? t("Checking and starting…", "Перевіряємо й починаємо…") : t("Start selected practice set", "Почати обраний набір практики")}</button>
      <p className="text-xs text-stone-600">{t("An existing session may be resumed instead. Nothing starts until you press Start.", "Натомість може бути продовжено наявну сесію. Нічого не починається до натискання кнопки.")}</p>
    </>}
  </section>;
}
