"use client";

import { isTaskOffline } from "./connection";
import { useRef, useEffect, useState } from "react";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import { ClipboardCheck, ShieldCheck } from "lucide-react";

import { api, ApiError, type SubmissionReviewPreview, type SubmissionReviewResult } from "@/lib/api";
import { useMentorStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

/** Keep connection secrets out of the UI; only explicit, plain endpoint/model identifiers are accepted here. */
export function reviewConnectionIsSafe(endpoint: string, model: string, apiKey: string, fallback: string): boolean {
  if (!endpoint || !model || !apiKey || endpoint !== endpoint.trim() || /[\s\\?#]/.test(endpoint)) return false;
  const resemblesSecret = (value: string) => /(?:^|[/:])(?:sk-|sk_|ghp_|github_pat_|xox[baprs]-|Bearer\s)/i.test(value);
  const plainModel = (value: string) => !/[\s\\?#&=]/.test(value) && !value.includes("://") && !resemblesSecret(value) && !value.includes(apiKey);
  if (!plainModel(model) || (fallback && !plainModel(fallback))) return false;
  try {
    const url = new URL(endpoint);
    if (!["https:", "http:"].includes(url.protocol) || !url.hostname || url.username || url.password) return false;
    // URL accepts an empty userinfo marker, so also reject it at the authority boundary.
    const authority = endpoint.match(/^https?:\/\/([^/]+)/i)?.[1];
    if (!authority || authority.includes("@")) return false;
    const decoded = decodeURIComponent(endpoint);
    return !decoded.includes(apiKey) && !resemblesSecret(decoded);
  } catch {
    return false;
  }
}

export function SubmissionReview({ taskId, offline = false, sourceBusy, sourceChanged, sessionCurrent, sourceActionReady }: {
  taskId: string;
  offline?: boolean;
  sourceBusy: boolean;
  sourceChanged: boolean;
  sessionCurrent: () => boolean;
  sourceActionReady: () => boolean;
}) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const mentor = useMentorStore();
  const [preview, setPreview] = useState<SubmissionReviewPreview | null>(null);
  const [result, setResult] = useState<SubmissionReviewResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const previewHeading = useRef<HTMLParagraphElement>(null);
  const resultHeading = useRef<HTMLParagraphElement>(null);
  const focusSource = useRef<Element | null>(null);
  const [status, setStatus] = useState<"preview" | "result" | null>(null);
  useEffect(() => {
    if (busy || !status) return;
    const source = focusSource.current;
    focusSource.current = null;
    if (source && (document.activeElement === source || document.activeElement === document.body)) (status === "preview" ? previewHeading : resultHeading).current?.focus();
  }, [busy, status]);
  const configured = Boolean(mentor.apiBaseUrl.trim() && mentor.model.trim() && mentor.apiKey.trim());
  const fallbackModels = mentor.fallbacks.split(",").map((name) => name.trim()).filter(Boolean).slice(0, 1);
  const safeConnection = configured && reviewConnectionIsSafe(mentor.apiBaseUrl, mentor.model, mentor.apiKey.trim(), fallbackModels[0] ?? "");

  const loadPreview = async () => {
    if (busy || sourceBusy || !sourceActionReady() || isTaskOffline() || !sessionCurrent()) return;
    focusSource.current = document.activeElement;
    setStatus(null);
    setBusy(true);
    setError("");
    // A failed re-read must never leave an older excerpt or findings eligible.
    setPreview(null);
    setResult(null);
    try {
      const next = await api.getSubmissionReviewPreview(taskId);
      if (!sessionCurrent()) return;
      setPreview(next);
      setStatus("preview");
      setResult(null);
    } catch (err) {
      if (!sessionCurrent()) return;
      setError(err instanceof ApiError && err.status === 404
        ? tr("Немає доступного збереженого коду. Запустіть або завершіть завдання; якщо код уже збережено, функція може бути недоступною в цій версії.", "No saved code available. Run or complete the task; if code is already saved, this feature may not be available in this version.")
        : tr("Не вдалося підготувати безпечний фрагмент.", "Could not prepare the review excerpt."));
    } finally {
      setBusy(false);
    }
  };

  const requestReview = async () => {
    if (!preview || !safeConnection || busy || sourceBusy || !sourceActionReady() || isTaskOffline() || !sessionCurrent()) return;
    focusSource.current = document.activeElement;
    setStatus(null);
    setBusy(true);
    setError("");
    setResult(null);
    try {
      const next = await api.requestSubmissionReview(taskId, preview.digest, {
        api_base_url: mentor.apiBaseUrl,
        api_key: mentor.apiKey,
        model: mentor.model,
        fallback_models: fallbackModels,
      });
      if (!sessionCurrent()) return;
      setResult(next);
      setStatus("result");
    } catch (err) {
      if (!sessionCurrent()) return;
      if (err instanceof ApiError && err.status === 409) {
        setPreview(null);
        setError(tr("Збережений код змінився. Підготуйте новий фрагмент перед надсиланням.", "Saved code changed. Prepare a new excerpt before sending."));
      } else {
        setError(tr("AI-огляд недоступний або не має підтверджених посилань на фрагмент. Спробуйте ще раз.", "AI review is unavailable or lacks verified excerpt references. Try again."));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card withShadow={false} className="min-w-0 space-y-3 p-4 sm:p-5">
      <div className="flex items-center gap-2">
        <ClipboardCheck className="h-5 w-5 shrink-0 text-indigo-600" />
        <h2 className="font-bold text-stone-900">{tr("Перевірка рішення: що може піти не так?", "Review the solution: what could go wrong?")}</h2>
      </div>
      <p className="text-sm text-stone-600">
        {tr("Перегляньте можливі логічні проблеми та питання для самоперевірки. Використовується останній код, збережений на сервері, а не незбережений текст редактора.", "Explore possible logic issues and self-check questions. Uses the most recent server-saved code, not your unsaved editor text.")}
      </p>
      {sourceChanged && !preview && !busy && <p role="status" className="text-xs text-amber-900">{tr("Відтоді була спроба зберегти код на сервері. Підготуйте новий фрагмент перед оглядом.", "A server-code save was attempted. Prepare a fresh excerpt before reviewing.")}</p>}
      {sourceBusy && <p role="status" className="text-xs text-stone-600">{tr("Зачекайте завершення запуску або збереження перед оглядом.", "Wait for the current run or save to finish before reviewing.")}</p>}
      <Button type="button" variant="secondary" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={busy || sourceBusy || offline} onClick={loadPreview}>
        {busy && !preview ? tr("Зачекайте…", "Please wait…") : tr("Підготувати фрагмент", "Prepare excerpt")}
      </Button>
      <p role="status" aria-atomic="true" className="text-xs text-stone-600">{busy ? tr("Очікуємо відповідь…", "Waiting for a response…") : status === "preview" ? tr("Фрагмент готовий до перегляду.", "Excerpt ready for review.") : status === "result" ? tr("Поради AI отримано.", "AI guidance received.") : ""}</p>
      {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{error}</p>}
      {preview && (
        <div className="min-w-0 space-y-3 rounded-md border border-border p-3">
          <p ref={previewHeading} tabIndex={-1} className="flex items-center gap-2 text-sm font-semibold text-stone-800 focus-visible:ring-2 focus-visible:ring-indigo-500">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" /> {tr("Точні дані для AI", "Exact data for AI")}
          </p>
          <p className="text-xs text-stone-600">
            {tr("Імена, коментарі, рядки та більшість чисел приховано. Номери рядків збережено. AI не бачить прихованих значень і не запускає код.", "Names, comments, strings and most numbers are hidden; line numbers remain. AI cannot see hidden values and does not run code.")}
          </p>
          <pre tabIndex={0} aria-label={tr("Точний фрагмент для AI", "Exact excerpt for AI")} className="min-w-0 max-w-full max-h-56 overflow-auto focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-md bg-[#232822] p-3 text-[13px] text-[#F1F3EF]">
            {preview.lines.map((line) => line.line + "  " + line.quote).join("\n") || tr("Немає видимих рядків", "No visible lines")}
          </pre>
          <ul className="list-inside list-disc [overflow-wrap:anywhere] text-xs text-stone-700">
            {preview.criteria.map((criterion) => <li key={criterion.id}>{criterion.id}. {criterion.text}</li>)}
          </ul>
          {safeConnection ? <>
            <p className="[overflow-wrap:anywhere] text-xs text-stone-600">{tr("Призначення: налаштований у вас AI-провайдер та основна модель.", "Destination: your configured AI provider and primary model.")}{" "}
              {fallbackModels.length > 0 && tr("Можливе використання однієї налаштованої резервної моделі.", "One configured fallback model may be used.")}{" "}
              <Link href="/settings" className="underline text-indigo-700">{tr("Перевірити налаштування", "Check settings")}</Link>.</p>
            <Button type="button" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={busy || sourceBusy || offline || preview.lines.length === 0 || preview.criteria.length === 0} onClick={requestReview}>
              {busy ? tr("AI переглядає…", "AI is reviewing…") : tr("Надіслати показаний фрагмент до мого AI", "Send the shown excerpt to my AI")}
            </Button>
          </> : configured ? <p role="alert" className="text-sm text-amber-950">{tr("З’єднання недійсне або може містити секрет у URL чи імені моделі. Нічого не надіслано. Перевірте", "The connection is invalid or may contain a secret in its URL or model name. Nothing was sent. Check")} <Link href="/settings" className="underline text-indigo-700">{tr("налаштування", "settings")}</Link>.</p> : <p className="text-sm text-stone-600">{tr("Спочатку налаштуйте модель у", "Configure your model in")} <Link href="/settings" className="underline text-indigo-700">{tr("налаштуваннях", "settings")}</Link>.</p>}
        </div>
      )}
      {result && (
        <div className="min-w-0 space-y-3 [overflow-wrap:anywhere]">
          <p ref={resultHeading} tabIndex={-1} className="text-sm font-semibold text-stone-800 focus-visible:ring-2 focus-visible:ring-indigo-500">{tr("Поради AI · не оцінка і не результат виконання", "AI guidance · neither a grade nor execution result")}</p>
          {result.findings.length === 0 ? <p className="text-sm text-stone-600">{tr("AI не повернув обґрунтованих зауважень. Це не підтверджує коректність; звірте критерії та запустіть перевірки.", "AI returned no substantiated findings. That does not prove correctness; check the criteria and run verification.")}</p>
            : result.findings.map((finding, index) => (
              <div key={index} className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-stone-900">
                <p className="font-semibold">{tr(`Рядок ${finding.line} · критерій ${finding.criterion_id}`, `Line ${finding.line} · criterion ${finding.criterion_id}`)}</p>
                <code className="block whitespace-pre-wrap [overflow-wrap:anywhere] text-xs">{finding.quote}</code>
                <p className="text-xs">{finding.criterion}</p>
                <p>{finding.question}</p>
              </div>
            ))}
        </div>
      )}
    </Card>
  );
}
