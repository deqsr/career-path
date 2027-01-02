"use client";

import * as React from "react";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { useMentorStore } from "@/lib/store";
import { isBrowserOffline } from "@/components/review/connection";

type Preview = Awaited<ReturnType<typeof api.previewGapSelfCheck>>;
type Draft = Awaited<ReturnType<typeof api.generateGapSelfCheck>>;

export function GapSelfCheck({ objectiveId, disabled }: { objectiveId: string; disabled: boolean }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const responseLocale = locale === "en" ? "en" : "uk";
  const mentor = useMentorStore();
  const configured = Boolean(mentor.apiKey.trim() && mentor.apiBaseUrl.trim() && mentor.model.trim());
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [consent, setConsent] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<"preview" | "generate" | "stale" | null>(null);
  const lock = React.useRef(false);

  async function loadPreview() {
    if (disabled || lock.current || isBrowserOffline()) return;
    lock.current = true;
    setPending(true); setError(null); setPreview(null); setConsent(false); setDraft(null);
    try { setPreview(await api.previewGapSelfCheck(objectiveId, responseLocale)); }
    catch { setError("preview"); }
    finally { lock.current = false; setPending(false); }
  }

  async function generate() {
    if (disabled || lock.current || isBrowserOffline() || !configured || !consent || preview?.status !== "ready") return;
    lock.current = true;
    setPending(true); setError(null); setConsent(false); setDraft(null);
    try {
      const result = await api.generateGapSelfCheck(objectiveId, {
        consent: true, preview_digest: preview.preview_digest, response_locale: preview.preview.response_locale,
        ai_connection: { api_base_url: mentor.apiBaseUrl, model: mentor.model, api_key: mentor.apiKey,
          fallback_models: mentor.fallbacks.split(",").map(value => value.trim()).filter(Boolean).slice(0, 1) },
      });
      setDraft(result);
      if (result.status === "no_verified_gap") setPreview({ status: "no_verified_gap", preview: null });
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        setPreview(null); setError("stale");
      } else setError("generate");
    } finally { lock.current = false; setPending(false); }
  }

  return <div className="mt-3 border-t border-indigo-100 pt-3 text-sm">
    <p className="font-semibold text-stone-900">{t("Чернетка питання для самоперевірки", "Draft a self-check question")}</p>
    <p className="mt-1 text-stone-600">{t("Поясни поняття власними словами або назви спосіб перевірки. Це не оцінювання.", "Explain the concept in your own words or name a way to verify it. This is not an assessment.")}</p>
    <button type="button" disabled={disabled || pending} onClick={() => void loadPreview()}
      className="mt-2 rounded-lg border border-indigo-300 px-3 py-2 font-semibold text-indigo-800 disabled:opacity-50">
      {preview || error === "stale" ? t("Оновити попередній перегляд", "Refresh preview") : t("Переглянути дані для AI", "Preview data for AI")}
    </button>
    {pending && <p role="status" className="mt-2 text-stone-600">{t("Запит обробляється…", "Request in progress…")}</p>}
    {error && <p role="alert" className="mt-2 text-rose-800">
      {error === "stale" ? t("Ціль змінилася. Оновіть перегляд і підтвердьте знову.", "The objective changed. Refresh the preview and consent again.")
        : error === "preview" ? t("Перегляд недоступний. Повторіть вручну.", "Preview unavailable. Retry manually.")
          : t("Не отримано чернетки. Повторіть вручну, якщо потрібно; стан попереднього запиту може бути невідомим.", "No draft received. Retry manually if needed; the earlier request may have an unknown outcome.")}
    </p>}
    {preview?.status === "no_verified_gap" && <p role="status" className="mt-2 text-stone-600">{t("Немає підтвердженої прогалини для цієї цілі. Це не доказ засвоєння.", "No verified gap for this objective. This is not proof of mastery.")}</p>}
    {preview?.status === "ready" && <div className="mt-3 rounded-lg border border-stone-200 p-3">
      <p className="font-semibold">{t("Дані для налаштованої моделі", "Data sent to the configured model")}</p>
      <dl className="mt-2 space-y-1 break-words">
        <div><dt className="text-xs text-stone-600">{t("Публічна назва авторської цілі", "Public authored objective title")}</dt><dd>{preview.preview.objective_title}</dd></div>
        <div><dt className="text-xs text-stone-600">{t("Мова відповіді", "Requested response language")}</dt><dd>{preview.preview.response_locale === "en" ? "English" : "Українська"}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-stone-600">{t("Модель також отримає стандартну інструкцію скласти одне питання. Відповіді, код, нотатки, ідентифікатори й результати спроб не надсилаються.", "The model also receives a fixed instruction to write one question. Answers, code, notes, identifiers and attempt results are not sent.")}</p>
      <p className="mt-2 text-xs text-stone-600">{t(`Враховано на сервері: ${preview.imperfect_attempts} неповних/неправильних із ${preview.verified_attempts} перевірених спроб. Ці числа не надсилаються.`, `Checked on server: ${preview.imperfect_attempts} partial/incorrect of ${preview.verified_attempts} verified attempts. These counts are not sent.`)}</p>
      {!configured ? <p className="mt-2 text-stone-600">{t("Спершу налаштуйте модель у меню ментора.", "Configure a model in mentor settings first.")}</p> : <>
        <label className="mt-3 flex items-start gap-2">
          <input type="checkbox" checked={consent} disabled={disabled || pending} onChange={event => setConsent(event.target.checked)} className="mt-1" />
          <span>{t("Дозволяю надіслати ці дані налаштованій моделі для однієї чернетки.", "I consent to send these data to my configured model for one draft.")}</span>
        </label>
        <button type="button" disabled={disabled || pending || !consent} onClick={() => void generate()}
          className="mt-2 rounded-lg bg-indigo-700 px-3 py-2 font-semibold text-white disabled:opacity-50">
          {t("Створити чернетку", "Generate draft")}
        </button>
      </>}
    </div>}
    {draft?.draft && <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
      <p className="font-semibold">{draft.status === "rule_based_fallback" ? t("Шаблонне питання: AI недоступний", "Rule-based question: AI unavailable") : t("AI-чернетка (неперевірена)", "AI draft (unverified)")}</p>
      <p className="mt-2 break-words whitespace-pre-wrap">{draft.draft.question}</p>
      <p className="mt-2 text-xs text-stone-600">{t("Лише в цій відкритій вкладці. Не опубліковано, не оцінено; не змінює знання, XP або графік.", "Only in this open tab. Unpublished and ungraded; does not change mastery, XP or schedule.")}</p>
      <button type="button" onClick={() => setDraft(null)} className="mt-2 text-indigo-700 underline">{t("Приховати чернетку", "Dismiss draft")}</button>
    </div>}
  </div>;
}
