"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { isBrowserOffline } from "@/components/review/connection";
import { SelectedPracticeChooser } from "./SelectedPracticeChooser";

type Result = Awaited<ReturnType<typeof api.practiceFormats>>;
type Format = Result["formats"][number];
const formatKey = (format: Format) => `${format.kind}:${format.category}`;

export function PracticeFormatChooser({ offline, busy, hasActivePractice, onStart, onStartSelected, onResume }: {
  offline: boolean;
  busy: boolean;
  hasActivePractice: boolean;
  onStart: (objectiveId: string) => Promise<void>;
  onStartSelected: (objectiveIds: string[]) => Promise<void>;
  onResume: () => Promise<void>;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [result, setResult] = React.useState<Result | null>(null);
  const [failed, setFailed] = React.useState(false);
  const [retry, setRetry] = React.useState(0);
  const [selected, setSelected] = React.useState("");
  const [objective, setObjective] = React.useState("");
  const [pending, setPending] = React.useState(true);
  const [stale, setStale] = React.useState(false);
  const epoch = React.useRef(0);
  const activePractice = React.useRef(hasActivePractice);

  React.useEffect(() => {
    const invalidate = () => { epoch.current += 1; setStale(true); setPending(false); };
    if (isBrowserOffline()) invalidate();
    window.addEventListener("offline", invalidate);
    return () => window.removeEventListener("offline", invalidate);
  }, []);
  React.useEffect(() => {
    activePractice.current = hasActivePractice;
    if (hasActivePractice) { epoch.current += 1; setStale(true); setPending(false); }
  }, [hasActivePractice]);

  React.useEffect(() => {
    if (activePractice.current || isBrowserOffline()) { setStale(true); setPending(false); return; }
    let current = true;
    const requestEpoch = ++epoch.current;
    const valid = () => current && requestEpoch === epoch.current;
    setPending(true);
    api.practiceFormats().then(data => {
      if (valid()) { setResult(data); setFailed(false); setStale(false); }
    }).catch(() => {
      if (valid()) { setFailed(true); setStale(true); }
    }).finally(() => { if (valid()) setPending(false); });
    return () => { current = false; };
  }, [retry]); // Reconnect or a changed session does not trigger reads.

  const freshnessUnconfirmed = offline || stale || failed || pending;
  const refresh = () => {
    if (offline || pending || hasActivePractice || isBrowserOffline()) return;
    setPending(true); setRetry(value => value + 1);
  };
  const freshness = freshnessUnconfirmed && <div role="status" className="mt-3 text-sm text-amber-800">
    {pending ? t("Перевіряємо доступні приклади…", "Checking available examples…")
      : result ? t("Раніше завантажені формати; актуальність не підтверджено. Оновіть перед запуском.", "Previously loaded formats; freshness unconfirmed. Refresh before starting.")
      : t("Формати недоступні. ", "Formats unavailable. ")}
    {" "}<button type="button" disabled={offline || pending} onClick={refresh}
      className="min-h-11 font-semibold underline disabled:opacity-50 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Повторити вручну", "Retry manually")}</button>
  </div>;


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
      ) : !result ? (
        freshness
      ) : !format || !choice ? (
        <>{freshness}<p className="mt-3 text-sm text-stone-600">{freshnessUnconfirmed ? t("У попередній вибірці не було нових варіантів.", "No fresh variants in the previous snapshot.") : t("Зараз немає доступних свіжих авторських варіантів для пройдених цілей.", "No fresh eligible authored variants for completed objectives are available right now.")}</p></>
      ) : (
        <>
          {freshness}
          <div className="mt-3 grid min-w-0 gap-3 sm:grid-cols-2">
            <label className="flex min-w-0 flex-col gap-1 text-sm font-semibold">
              {t("Формат", "Format")}
              <select value={formatKey(format)} disabled={busy || freshnessUnconfirmed} onChange={event => {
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
          <button type="button" disabled={busy || freshnessUnconfirmed} onClick={() => { if (!isBrowserOffline() && !freshnessUnconfirmed) void onStart(choice.objective_id); }}
            className="mt-3 rounded-lg bg-indigo-700 px-4 py-2.5 text-sm font-semibold text-white disabled:opacity-50">
            {t("Почати практику обраної цілі", "Start practice for this objective")}
          </button>
          <p className="mt-2 text-xs text-stone-600">
            {t("При запуску сервер повторно добере доступний варіант; формат або час можуть змінитися. Якщо вже відкрито сесію, вона буде відновлена.", "The server rechecks available variants at launch; the format or time can change. An existing session will resume instead.")}
          </p>
        </>
      )}
      {!hasActivePractice && result && <SelectedPracticeChooser choices={result.formats.flatMap(item => item.choices)}
        fresh={!freshnessUnconfirmed} busy={busy} hasActivePractice={hasActivePractice} locale={locale}
        onStart={onStartSelected} />}
    </section>
  );
}
