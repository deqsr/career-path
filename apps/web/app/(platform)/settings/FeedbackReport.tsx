"use client";

import * as React from "react";
import { buildFeedbackReport, type BrowserSignal, type FeedbackFields } from "./feedbackReportText";

const initialFields: FeedbackFields = { title: "", reproduction: "", expected: "", observed: "" };

function browserSignal(): BrowserSignal {
  if (typeof navigator === "undefined" || typeof navigator.onLine !== "boolean") return "unknown";
  return navigator.onLine ? "online" : "offline";
}

export function FeedbackReport({ locale }: { locale: string }) {
  const english = locale === "en";
  const [fields, setFields] = React.useState(initialFields);
  const [includeLocale, setIncludeLocale] = React.useState(false);
  const [includeBrowser, setIncludeBrowser] = React.useState(false);
  const [preview, setPreview] = React.useState<string | null>(null);
  const [copyStatus, setCopyStatus] = React.useState<"copied" | "error" | null>(null);
  const label = (en: string, uk: string) => english ? en : uk;
  const invalidate = () => { setPreview(null); setCopyStatus(null); };
  const edit = (field: keyof FeedbackFields, value: string) => {
    setFields(previous => ({ ...previous, [field]: value }));
    invalidate();
  };
  const prepare = () => {
    if (!fields.title.trim() || !fields.observed.trim()) return;
    setPreview(buildFeedbackReport(fields, english, {
      ...(includeLocale && (locale === "en" || locale === "uk") ? { locale } : {}),
      ...(includeBrowser ? { browser: browserSignal() } : {}),
    }));
    setCopyStatus(null);
  };
  const copy = async () => {
    if (!preview?.trim()) return;
    try {
      await navigator.clipboard.writeText(preview);
      setCopyStatus("copied");
    } catch {
      setCopyStatus("error");
    }
  };

  return (
    <details className="rounded-xl border border-stone-200 bg-white p-4">
      <summary className="cursor-pointer font-semibold text-stone-900">{label("Prepare a bug or feedback report", "Підготувати звіт про помилку чи відгук")}</summary>
      <div className="mt-3 min-w-0 space-y-3 text-sm text-stone-700">
        <p>{label("Describe what happened so another person can reproduce and fix it. This is a private draft, not a mastery assessment. Nothing is sent or saved by the app.", "Опиши, що сталося, щоб інша людина могла відтворити й виправити проблему. Це приватна чернетка, не оцінка майстерності. Застосунок нічого не надсилає і не зберігає.")}</p>
        <p className="rounded bg-amber-50 p-2 text-xs text-amber-950">{label("Do not paste API keys, passwords, account details, private code, answers or chat/terminal logs. Write only what is needed to explain the issue.", "Не вставляй ключі API, паролі, дані акаунта, приватний код, відповіді чи журнали діалогу/термінала. Опиши лише необхідне для пояснення проблеми.")}</p>
        <label className="block font-semibold">
          {label("Short title (required)", "Коротка назва (обов’язково)")}
          <input value={fields.title} onChange={event => edit("title", event.target.value)} maxLength={200}
            className="mt-1 min-h-10 w-full rounded-lg border border-stone-300 px-2 py-1 font-normal"
            placeholder={label("e.g. Review answer disappears after reconnect", "Напр., відповідь зникає після відновлення зв’язку")} />
        </label>
        {([
          ["reproduction", label("Steps to reproduce", "Кроки відтворення"), label("Where were you? What did you click or do, in order?", "Де ти був? Що натиснув чи зробив, у якому порядку?")],
          ["expected", label("Expected behavior", "Очікувана поведінка"), label("What should have happened?", "Що мало статися?")],
          ["observed", label("Observed behavior (required)", "Спостережувана поведінка (обов’язково)"), label("What actually happened? Include a short exact symptom.", "Що відбулося насправді? Коротко опиши точний симптом.")],
        ] as const).map(([field, name, hint]) => (
          <label key={field} className="block font-semibold">
            {name}
            <textarea value={fields[field]} onChange={event => edit(field, event.target.value)} maxLength={2000} rows={3}
              className="mt-1 w-full rounded-lg border border-stone-300 p-2 font-normal" placeholder={hint} />
          </label>
        ))}
        <fieldset className="space-y-2 rounded-lg bg-stone-50 p-3">
          <legend className="font-semibold">{label("Optional context (off by default)", "Додатковий контекст (вимкнено за замовчуванням)")}</legend>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={includeLocale} onChange={event => { setIncludeLocale(event.target.checked); invalidate(); }} className="mt-1" />
            <span>{label("Include interface language only", "Додати лише мову інтерфейсу")}</span>
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" checked={includeBrowser} onChange={event => { setIncludeBrowser(event.target.checked); invalidate(); }} className="mt-1" />
            <span>{label("Include browser connection signal at the time of preview (not server/provider health)", "Додати сигнал зв’язку браузера під час підготовки (не стан сервера чи провайдера)")}</span>
          </label>
        </fieldset>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={prepare} disabled={!fields.title.trim() || !fields.observed.trim()}
            className="min-h-10 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 font-semibold text-indigo-900 disabled:opacity-50">
            {label("Prepare editable report", "Підготувати редагований звіт")}
          </button>
          <button type="button" onClick={() => { setFields(initialFields); setIncludeLocale(false); setIncludeBrowser(false); invalidate(); }}
            className="min-h-10 rounded-lg border border-stone-300 px-3 py-2">{label("Clear local draft", "Очистити локальну чернетку")}</button>
        </div>
        {!fields.title.trim() || !fields.observed.trim() ? <p className="text-xs">{label("Add at least a title and observed behavior. If another field is unknown, leave it blank.", "Вкажи принаймні назву та спостережувану поведінку. Якщо інше поле невідоме, залиш його порожнім.")}</p> : null}
        {preview !== null && <div className="space-y-2 rounded-lg border border-stone-200 p-3">
          <p className="text-xs">{label("Review and redact this exact text. No account, connection settings, private work or history was attached automatically. Changing the fields/options above resets the preview.", "Перевір і відредагуй точний текст. Дані акаунта, налаштування підключення, приватна робота чи історія автоматично не додаються. Зміна полів/параметрів скидає цей перегляд.")}</p>
          <label className="block font-semibold">
            {label("Editable report preview", "Редагований попередній перегляд звіту")}
            <textarea value={preview} onChange={event => { setPreview(event.target.value); setCopyStatus(null); }} maxLength={12000} rows={12}
              className="mt-1 w-full rounded-lg border border-stone-300 p-2 font-mono text-xs font-normal" />
          </label>
          <button type="button" onClick={() => void copy()} disabled={!preview.trim()}
            className="min-h-10 rounded-lg border border-stone-300 px-3 py-2 font-semibold disabled:opacity-50">{label("Copy this text", "Копіювати цей текст")}</button>
          {copyStatus && <p role="status" className="text-xs">{copyStatus === "copied"
            ? label("Copied to your clipboard. Nothing was submitted.", "Скопійовано до буфера обміну. Нічого не надіслано.")
            : label("Clipboard unavailable. Select and copy the text manually.", "Буфер обміну недоступний. Виділи й скопіюй текст вручну.")}</p>}
        </div>}
      </div>
    </details>
  );
}
