"use client";

import { useTranslation } from "@/lib/i18n";

export type NoteAIConsentProps = {
  scope: string;
  model: string;
  fallbackModel?: string;
  destination: string;
  previewText: string | null;
  previewLoading: boolean;
  busy: boolean;
  offline: boolean;
  consent: boolean;
  onPreview: () => void;
  onConsent: (checked: boolean) => void;
  onSend: () => void;
  sendLabel: string;
  previewAvailable: boolean;
};

export function NoteAIConsent({
  scope, model, fallbackModel, destination, previewText, previewLoading,
  busy, offline, consent, onPreview, onConsent, onSend, sendLabel, previewAvailable,
}: NoteAIConsentProps) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  return (
    <section className="min-w-0 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
      <h3 className="font-semibold text-indigo-950">{t("Перевірка даних перед AI-запитом", "Review data before an AI request")}</h3>
      <p className="text-sm text-stone-700">{scope}</p>
      <dl className="grid min-w-0 gap-1 text-xs text-stone-700">
        <div><dt className="inline font-semibold">{t("Адресат: ", "Destination: ")}</dt><dd className="inline break-all">{destination || "—"}</dd></div>
        <div><dt className="inline font-semibold">{t("Модель: ", "Model: ")}</dt><dd className="inline break-all">{model || "—"}</dd></div>
        {fallbackModel && <div><dt className="inline font-semibold">{t("Резервна модель: ", "Fallback model: ")}</dt><dd className="inline break-all">{fallbackModel}</dd></div>}
      </dl>
      {!previewAvailable && <p className="text-xs text-amber-900">{t("Потрібна збережена нотатка або тема, активна сесія й налаштована AI-модель.", "A saved note or topic, an active session and configured AI model are required.")}</p>}
      <button type="button" disabled={busy || offline || previewLoading || !previewAvailable} onClick={onPreview}
        className="min-h-11 rounded-lg border border-indigo-300 bg-white px-3 font-semibold text-indigo-800 disabled:opacity-50">
        {previewLoading ? t("Завантаження попереднього перегляду…", "Loading preview…") : t("Переглянути точні дані", "Preview exact data")}
      </button>
      {previewText !== null && <div className="min-w-0 space-y-2">
        <p className="text-xs font-semibold text-stone-700">{t("Дані, які буде надіслано моделі (прочитайте перед підтвердженням):", "Data that will be sent to the model (review before consenting):")}</p>
        <pre className="max-h-64 overflow-auto whitespace-pre-wrap break-words rounded-lg border border-stone-200 bg-white p-3 text-xs text-stone-800">{previewText}</pre>
        <label className="flex items-start gap-2 text-sm text-stone-800">
          <input type="checkbox" checked={consent} disabled={busy || previewLoading || offline}
            onChange={event => onConsent(event.target.checked)} className="mt-1 h-4 w-4 shrink-0" />
          <span>{t("Я переглянув(-ла) ці дані й дозволяю надіслати їх до вказаної моделі.", "I reviewed these data and consent to sending them to the listed model.")}</span>
        </label>
        <button type="button" disabled={!consent || busy || previewLoading || offline} onClick={onSend}
          className="min-h-11 rounded-lg bg-indigo-600 px-4 font-semibold text-white disabled:opacity-50">
          {sendLabel}
        </button>
      </div>}
      <p className="text-xs text-stone-600">{t("Попередній перегляд не запускає AI. Після згоди постачальник може обробляти показані дані разом із фіксованими інструкціями генерації. Якщо тут є конфіденційні дані, скасуйте дію й відредагуйте нотатки.", "Preview does not invoke AI. After consent, the provider may process the displayed data with fixed generation instructions. If sensitive data appears, cancel and edit the saved notes first.")}</p>
    </section>
  );
}
