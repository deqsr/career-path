"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";

type Result = Awaited<ReturnType<typeof api.practiceFormats>>;
type Format = Result["formats"][number];
const formatKey = (format: Format) => `${format.kind}:${format.category}`;

export function PracticeFormatChooser({ offline, busy, hasActivePractice, onStart, onResume }: {
  offline: boolean;
  busy: boolean;
  hasActivePractice: boolean;
  onStart: (objectiveId: string) => Promise<void>;
  onResume: () => Promise<void>;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [result, setResult] = React.useState<Result | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const [selected, setSelected] = React.useState("");
  const [objective, setObjective] = React.useState("");

  React.useEffect(() => {
    if (offline || hasActivePractice || (typeof navigator !== "undefined" && navigator.onLine === false)) return;
    let current = true;
    api.practiceFormats().then(data => {
      if (current) { setResult(data); setFailed(false); }
    }).catch(() => {
      if (current) setFailed(true);
    });
    return () => { current = false; };
  }, [retry, offline, hasActivePractice]);

  const format = result?.formats.find(item => formatKey(item) === selected) ?? result?.formats[0];
  const choice = format?.choices.find(item => item.objective_id === objective) ?? format?.choices[0];
  const labels: Record<string, string> = {
    choice: t("Вибір відповіді", "Multiple choice"),
    predict_output: t("Прогноз виводу", "Predict output"),
    short_answer: t("Коротка відповідь", "Short answer"),
    code: t("Код", "Code"),
  };
  const label = (item: Format) => `${labels[item.kind] ?? item.kind} · ${item.category === "practice_only"
    ? t("Лише для практики", "Practice-only variant") : t("Звичайний варіант", "Regular variant")}`;

  return (
    <section className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
      <h2 className="text-lg font-bold text-stone-900">{t("Обрати формат нового прикладу", "Choose a fresh practice format")}</h2>
      <p className="mt-1 text-sm text-stone-600">{t("Формати взято з опублікованих авторських завдань, а не з оцінки складності чи засвоєння.", "Formats reflect published authored items, not calibrated difficulty or mastery.")}</p>
      {hasActivePractice ? (
        <div className="mt-3 text-sm text-stone-700">
          <p>{t("Спершу продовжіть незавершену практику.", "Resume your existing practice before starting another.")}</p>
          <button type="button" disabled={busy} onClick={() => void onResume()}
            className="mt-2 rounded-lg border border-indigo-300 px-4 py-2 font-semibold text-indigo-800 disabled:opacity-50">
            {t("Продовжити практику", "Resume practice")}
          </button>
        </div>
      ) : offline ? (
        <p role="status" className="mt-3 text-sm text-stone-600">{t("Нові приклади можна перевірити після відновлення з’єднання.", "Fresh examples can be checked after reconnecting.")}</p>
      ) : failed ? (
        <p role="status" className="mt-3 text-sm text-stone-600">
          {t("Формати поки недоступні. ", "Practice formats are temporarily unavailable. ")}
          <button type="button" onClick={() => { setFailed(false); setRetry(value => value + 1); }}
            className="font-semibold text-indigo-700 underline">{t("Повторити", "Retry")}</button>
        </p>
      ) : !result ? (
        <p role="status" className="mt-3 text-sm text-stone-600">{t("Перевіряємо доступні приклади…", "Checking available examples…")}</p>
      ) : !format || !choice ? (
        <p className="mt-3 text-sm text-stone-600">{t("Зараз немає доступних свіжих авторських варіантів для пройдених цілей.", "No fresh eligible authored variants for completed objectives are available right now.")}</p>
      ) : (
        <>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
              {t("Формат", "Format")}
              <select value={formatKey(format)} disabled={busy} onChange={event => {
                setSelected(event.target.value); setObjective("");
              }} className="min-w-0 rounded-lg border border-stone-300 bg-white p-2 text-sm font-normal">
                {result.formats.map(item => <option key={formatKey(item)} value={formatKey(item)}>{label(item)} · {item.available_objectives}</option>)}
              </select>
            </label>
            <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
              {t("Навчальна ціль", "Learning objective")}
              <select value={choice.objective_id} disabled={busy} onChange={event => setObjective(event.target.value)}
                className="min-w-0 rounded-lg border border-stone-300 bg-white p-2 text-sm font-normal">
                {format.choices.map(item => <option key={item.objective_id} value={item.objective_id}>{item.skill}</option>)}
              </select>
            </label>
          </div>
          <p className="mt-3 text-sm text-stone-700">
            {t(`Приблизний авторський час: ${choice.estimated_seconds} с.`, `Authored time estimate: ${choice.estimated_seconds}s.`)}{" "}
            {choice.independent_accuracy === null
              ? t("Немає перевіреної самостійної вибірки.", "No verified independent sample yet.")
              : t(`${Math.round(choice.independent_accuracy * 100)}% правильних із ${choice.independent_attempts} перевірених самостійних спроб.`,
                  `${Math.round(choice.independent_accuracy * 100)}% correct across ${choice.independent_attempts} verified independent attempts.`)}
          </p>
          {format.category === "practice_only" && <p className="mt-1 text-xs text-stone-600">
            {t("Цей авторський варіант призначено лише для практики; це не доказ переносу знань.", "This authored variant is designated practice-only; it is not proof of transfer.")}
          </p>}
          <button type="button" disabled={busy} onClick={() => void onStart(choice.objective_id)}
            className="mt-3 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {t("Почати практику обраної цілі", "Start practice for this objective")}
          </button>
          <p className="mt-2 text-xs text-stone-600">
            {t("При запуску сервер повторно добере доступний варіант; формат або час можуть змінитися. Якщо вже відкрито сесію, вона буде відновлена.", "The server rechecks available variants at launch; the format or time can change. An existing session will resume instead.")}
          </p>
        </>
      )}
    </section>
  );
}
