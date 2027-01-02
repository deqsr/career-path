"use client";

import * as React from "react";
import { api, ApiError } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { useMentorStore } from "@/lib/store";
import { validReviewAiConnection } from "@/components/review/aiConsent";
import { isBrowserOffline } from "@/components/review/connection";

type Preview = Awaited<ReturnType<typeof api.previewGapSelfCheck>>;
type Draft = Awaited<ReturnType<typeof api.generateGapSelfCheck>>;

export function GapSelfCheck({ objectiveId, disabled }: { objectiveId: string; disabled: boolean }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const responseLocale = locale === "en" ? "en" : "uk";
  const mentor = useMentorStore();
  const configured = validReviewAiConnection(mentor);
  const [preview, setPreview] = React.useState<Preview | null>(null);
  const [draft, setDraft] = React.useState<Draft | null>(null);
  const [consent, setConsent] = React.useState(false);
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<"preview" | "generate" | "stale" | null>(null);
  const lock = React.useRef(false);
  const previewTrigger = React.useRef<HTMLButtonElement>(null);
  const previewHeading = React.useRef<HTMLParagraphElement>(null);
  const draftHeading = React.useRef<HTMLParagraphElement>(null);
  const focusSource = React.useRef<Element | null>(null);
  const focusTarget = React.useRef<"preview" | "draft" | "discard" | null>(null);
  React.useEffect(() => {
    if (pending || !focusTarget.current) return;
    const target = focusTarget.current, source = focusSource.current;
    focusTarget.current = null;
    focusSource.current = null;
    if (target === "discard") previewTrigger.current?.focus();
    else if (source && (document.activeElement === source || document.activeElement === document.body)) (target === "draft" ? draftHeading : previewHeading).current?.focus();
  }, [pending, preview, draft]);

  async function loadPreview() {
    if (disabled || lock.current || isBrowserOffline()) return;
    lock.current = true;
    focusSource.current = document.activeElement;
    setPending(true); setError(null); setPreview(null); setConsent(false); setDraft(null);
    try { setPreview(await api.previewGapSelfCheck(objectiveId, responseLocale)); focusTarget.current = "preview"; }
    catch { setError("preview"); }
    finally { lock.current = false; setPending(false); }
  }

  async function generate() {
    if (disabled || lock.current || isBrowserOffline() || !configured || !consent || preview?.status !== "ready") return;
    lock.current = true;
    focusSource.current = document.activeElement;
    setPending(true); setError(null); setConsent(false); setDraft(null);
    try {
      const result = await api.generateGapSelfCheck(objectiveId, {
        consent: true, preview_digest: preview.preview_digest, response_locale: preview.preview.response_locale,
        ai_connection: { api_base_url: mentor.apiBaseUrl.trim(), model: mentor.model.trim(), api_key: mentor.apiKey,
          fallback_models: mentor.fallbacks.split(",").map(value => value.trim()).filter(Boolean).slice(0, 1) },
      });
      setDraft(result);
      focusTarget.current = result.draft ? "draft" : "preview";
      if (result.status === "no_verified_gap" || result.status === "active_session") setPreview({ status: result.status, preview: null });
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409) {
        setPreview(null); setError("stale");
      } else setError("generate");
    } finally { lock.current = false; setPending(false); }
  }

  return <div className="min-w-0 mt-3 [overflow-wrap:anywhere] border-t border-indigo-100 pt-3 text-sm">
    <p className="font-semibold text-stone-900">{t("Чернетка питання для самоперевірки", "Draft a self-check question")}</p>
    <p className="mt-1 text-stone-600">{t("Поясни поняття власними словами або назви спосіб перевірки. Це не оцінювання.", "Explain the concept in your own words or name a way to verify it. This is not an assessment.")}</p>
    <button ref={previewTrigger} type="button" disabled={disabled || pending || !!draft?.draft} onClick={() => void loadPreview()}
      className="mt-2 min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg border border-indigo-300 px-3 py-2 font-semibold text-indigo-800 disabled:opacity-50">
      {preview || error === "stale" ? t("Оновити попередній перегляд", "Refresh preview") : t("Переглянути дані для AI", "Preview data for AI")}
    </button>
    <p role="status" aria-atomic="true" className="mt-2 text-stone-600">{pending ? t("Запит обробляється…", "Request in progress…") : draft?.draft ? t("Чернетка готова.", "Draft ready.") : preview?.status === "ready" ? t("Попередній перегляд готовий.", "Preview ready.") : ""}</p>
    {error && <p role="alert" className="mt-2 text-rose-800">
      {error === "stale" ? t("Ціль змінилася. Оновіть перегляд і підтвердьте знову.", "The objective changed. Refresh the preview and consent again.")
        : error === "preview" ? t("Перегляд недоступний. Повторіть вручну.", "Preview unavailable. Retry manually.")
          : t("Не отримано чернетки. Повторіть вручну, якщо потрібно; стан попереднього запиту може бути невідомим.", "No draft received. Retry manually if needed; the earlier request may have an unknown outcome.")}
    </p>}
    {preview?.status === "active_session" && <p ref={previewHeading} tabIndex={-1} role="status" className="mt-2 rounded-lg bg-amber-50 p-3 text-amber-950 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Є відкрита сесія повторення або практики. Запит до AI не надсилався. Поверніться до поточної сесії, завершіть її та оновіть попередній перегляд.", "A review or practice session is open. No AI request was sent. Return to the existing session, finish it, and refresh the preview.")}</p>}
    {preview?.status === "no_verified_gap" && <p ref={previewHeading} tabIndex={-1} role="status" className="mt-2 text-stone-600 focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Немає підтвердженої прогалини для цієї цілі. Це не доказ засвоєння.", "No verified gap for this objective. This is not proof of mastery.")}</p>}
    {preview?.status === "ready" && <div className="mt-3 rounded-lg border border-stone-200 p-3">
      <p ref={previewHeading} tabIndex={-1} className="font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Дані для налаштованої моделі", "Data sent to the configured model")}</p>
      <dl className="mt-2 space-y-1 [overflow-wrap:anywhere]">
        <div><dt className="text-xs text-stone-600">{t("Публічна назва авторської цілі", "Public authored objective title")}</dt><dd>{preview.preview.objective_title}</dd></div>
        <div><dt className="text-xs text-stone-600">{t("Мова відповіді", "Requested response language")}</dt><dd>{preview.preview.response_locale === "en" ? "English" : "Українська"}</dd></div>
      </dl>
      <p className="mt-2 text-xs text-stone-600">{t("Модель також отримає стандартну інструкцію скласти одне питання. Відповіді, код, нотатки, ідентифікатори й результати спроб не надсилаються.", "The model also receives a fixed instruction to write one question. Answers, code, notes, identifiers and attempt results are not sent.")}</p>
      <p className="mt-2 text-xs text-stone-600">{t(`Враховано на сервері: ${preview.imperfect_attempts} неповних/неправильних із ${preview.verified_attempts} перевірених спроб. Ці числа не надсилаються.`, `Checked on server: ${preview.imperfect_attempts} partial/incorrect of ${preview.verified_attempts} verified attempts. These counts are not sent.`)}</p>
      {!configured ? <p className="mt-2 text-stone-600">{t("Спершу налаштуйте дійсне безпечне з’єднання в меню ментора.", "Configure a valid, safe connection in mentor settings first.")}</p> : <>
        <label className="mt-3 flex items-start gap-2">
          <input type="checkbox" checked={consent} disabled={disabled || pending || !!draft?.draft} onChange={event => setConsent(event.target.checked)} className="mt-1 size-5 shrink-0 accent-indigo-600" />
          <span>{t("Дозволяю надіслати ці дані налаштованій моделі для однієї чернетки.", "I consent to send these data to my configured model for one draft.")}</span>
        </label>
        <button type="button" disabled={disabled || pending || !consent || !!draft?.draft} onClick={() => void generate()}
          className="mt-2 min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg bg-indigo-700 px-3 py-2 font-semibold text-white disabled:opacity-50">
          {t("Створити чернетку", "Generate draft")}
        </button>
      </>}
    </div>}
    {draft?.draft && <div className="mt-3 rounded-lg border border-indigo-200 bg-indigo-50/50 p-3">
      <p ref={draftHeading} tabIndex={-1} className="font-semibold focus-visible:ring-2 focus-visible:ring-indigo-500">{draft.status === "rule_based_fallback" ? t("Шаблонне питання: AI недоступний", "Rule-based question: AI unavailable") : t("AI-чернетка (неперевірена)", "AI draft (unverified)")}</p>
      <p className="mt-2 [overflow-wrap:anywhere] whitespace-pre-wrap">{draft.draft.question}</p>
      <p className="mt-2 text-xs text-stone-600">{t("Лише в цій відкритій вкладці. Не опубліковано, не оцінено; не змінює знання, XP або графік.", "Only in this open tab. Unpublished and ungraded; does not change mastery, XP or schedule.")}</p>
      <LocalReflection
        question={draft.draft.question}
        title={preview?.status === "ready" ? preview.preview.objective_title : ""}
        source={draft.status === "rule_based_fallback" ? "rule_based" : "ai"}
        onDiscard={() => { focusTarget.current = "discard"; setDraft(null); }}
      />
    </div>}
  </div>;
}

function LocalReflection({ question, title, source, onDiscard }: {
  question: string;
  title: string;
  source: "ai" | "rule_based";
  onDiscard: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [answer, setAnswer] = React.useState("");
  const [verification, setVerification] = React.useState("");
  const [showHandoff, setShowHandoff] = React.useState(false);
  const [copyState, setCopyState] = React.useState<"idle" | "copied" | "manual">("idle");
  const handoffRef = React.useRef<HTMLTextAreaElement>(null);
  const copyButton = React.useRef<HTMLButtonElement>(null);
  const [copiedText, setCopiedText] = React.useState<string | null>(null);
  React.useEffect(() => {
    if (showHandoff) handoffRef.current?.focus();
  }, [showHandoff]);
  const reflectionRevision = React.useRef(0);
  const hasReflection = Boolean(answer.trim() || verification.trim());
  const handoff = [
    t("Самоперевірка — неперевірена, без оцінки", "Self-check reflection — unverified, ungraded"),
    title && t("Навчальна ціль: ", "Learning objective: ") + title,
    t("Джерело питання: ", "Question source: ") +
      (source === "rule_based" ? t("шаблонне питання", "rule-based question") : t("неперевірена AI-чернетка", "unverified AI draft")),
    t("Запитання: ", "Question: ") + question,
    t("Моє пояснення: ", "My explanation: ") + (answer.trim() || t("(не заповнено)", "(not provided)")),
    t("Як я перевірю пояснення: ", "How I will verify it: ") + (verification.trim() || t("(не заповнено)", "(not provided)")),
    t("Попроси перевірити припущення й план перевірки; не вважай це доказом засвоєння.", "Review my assumptions and verification plan; do not treat this as evidence of mastery."),
  ].filter(Boolean).join("\n\n");

  function update(setter: (value: string) => void, value: string) {
    reflectionRevision.current += 1;
    setter(value); setCopyState("idle"); setCopiedText(null);
  }

  async function copy() {
    const revision = ++reflectionRevision.current;
    setCopyState("idle"); setCopiedText(null);
    try {
      if (!navigator.clipboard?.writeText) throw new Error("Clipboard unavailable");
      await navigator.clipboard.writeText(handoff);
      if (revision === reflectionRevision.current && handoffRef.current?.value === handoff) { setCopiedText(handoff); setCopyState("copied"); }
    } catch {
      if (revision !== reflectionRevision.current || handoffRef.current?.value !== handoff) return;
      setCopiedText(handoff); setCopyState("manual");
      if (document.activeElement === copyButton.current || document.activeElement === document.body) { handoffRef.current?.focus(); handoffRef.current?.select(); }
    }
  }

  return <div className="mt-4 space-y-3 border-t border-indigo-200 pt-4">
    <p className="font-semibold text-stone-900">{t("Спочатку сформулюй власну відповідь", "Form your own answer first")}</p>
    <label className="block">
      <span className="font-medium">{t("Моє пояснення", "My explanation")}</span>
      <textarea value={answer} onChange={event => update(setAnswer, event.target.value)} maxLength={4000}
        rows={3} className="mt-1 w-full min-w-0 max-w-full resize-y rounded-lg border border-stone-300 bg-white p-2 focus-visible:ring-2 focus-visible:ring-indigo-500"
        placeholder={t("Що відбувається і чому?", "What happens, and why?")} />
    </label>
    <label className="block">
      <span className="font-medium">{t("План перевірки", "Verification plan")}</span>
      <textarea value={verification} onChange={event => update(setVerification, event.target.value)} maxLength={4000}
        rows={3} className="mt-1 w-full rounded-lg border border-stone-300 bg-white p-2"
        placeholder={t("Який приклад, крайовий випадок чи спостереження підтвердить або спростує пояснення?", "What example, edge case or observation would confirm or refute your explanation?")} />
    </label>
    <p className="text-xs text-stone-600">{t("Текст залишається лише в цій відкритій картці; зміна сторінки або запуск сесії його втратить. Нічого не надсилається й не зберігається автоматично.", "Text stays in this open card only; navigating away or starting a session loses it. Nothing is sent or saved automatically.")}</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={!hasReflection} aria-expanded={showHandoff && hasReflection} onClick={() => { reflectionRevision.current += 1; setShowHandoff(value => !value); setCopyState("idle"); setCopiedText(null); }}
        className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg border border-indigo-300 px-3 py-2 font-semibold text-indigo-800 disabled:opacity-50">
        {showHandoff ? t("Сховати текст для рев’ю", "Hide review handoff") : t("Переглянути текст для рев’ю", "Preview review handoff")}
      </button>
      <button type="button" onClick={onDiscard} className="min-h-11 max-w-full px-2 text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">
        {t("Видалити чернетку й відповіді", "Discard draft and reflection")}
      </button>
    </div>
    {showHandoff && hasReflection && <div className="space-y-2">
      <label className="block">
        <span className="font-semibold">{t("Текст для ручного копіювання", "Text for manual sharing")}</span>
        <textarea ref={handoffRef} value={handoff} readOnly rows={8}
          className="mt-1 w-full min-w-0 max-w-full resize-y rounded-lg border border-stone-300 bg-white p-2 text-xs focus-visible:ring-2 focus-visible:ring-indigo-500" />
      </label>
      <p className="text-xs text-stone-600">{t("Копіювання не надсилає текст ментору. Самостійно перевірте й оберіть, кому його передати.", "Copying does not send text to the mentor. Review it and choose who to share it with yourself.")}</p>
      <button ref={copyButton} type="button" onClick={() => void copy()} className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg bg-indigo-700 px-3 py-2 font-semibold text-white">
        {t("Скопіювати текст", "Copy handoff")}
      </button>
      <p role="status" aria-atomic="true" className="text-xs text-stone-700">
        {copiedText === handoff && copyState === "copied" ? t("Скопійовано.", "Copied.") : copiedText === handoff && copyState === "manual" ? t("Буфер недоступний. Виділіть і скопіюйте текст вручну.", "Clipboard unavailable. Select and copy the text manually.") : ""}
      </p>
    </div>}
  </div>;
}
