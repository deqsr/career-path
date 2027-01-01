"use client";

import { useState } from "react";
import Link from "next/link";
import { ClipboardCheck, ShieldCheck } from "lucide-react";

import { api, ApiError, type SubmissionReviewPreview, type SubmissionReviewResult } from "@/lib/api";
import { useMentorStore } from "@/lib/store";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

export function SubmissionReview({ taskId }: { taskId: string }) {
  const mentor = useMentorStore();
  const [preview, setPreview] = useState<SubmissionReviewPreview | null>(null);
  const [result, setResult] = useState<SubmissionReviewResult | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const configured = Boolean(mentor.apiBaseUrl.trim() && mentor.model.trim() && mentor.apiKey.trim());

  const loadPreview = async () => {
    setBusy(true);
    setError("");
    setPreview(null);
    setResult(null);
    try {
      setPreview(await api.getSubmissionReviewPreview(taskId));
    } catch (err) {
      setError(err instanceof ApiError && err.status === 404
        ? "Немає доступного збереженого коду. Запустіть або завершіть завдання; якщо код уже збережено, функція може бути недоступною в цій версії."
        : "Не вдалося підготувати безпечний фрагмент.");
    } finally {
      setBusy(false);
    }
  };

  const requestReview = async () => {
    if (!preview || !configured || busy) return;
    setBusy(true);
    setError("");
    setResult(null);
    try {
      setResult(await api.requestSubmissionReview(taskId, preview.digest, {
        api_base_url: mentor.apiBaseUrl,
        api_key: mentor.apiKey,
        model: mentor.model,
        fallback_models: mentor.fallbacks.split(",").map((name) => name.trim()).filter(Boolean).slice(0, 1),
      }));
    } catch (err) {
      if (err instanceof ApiError && err.status === 409) {
        setPreview(null);
        setError("Збережений код змінився. Підготуйте новий фрагмент перед надсиланням.");
      } else {
        setError("AI-огляд недоступний або не має підтверджених посилань на фрагмент. Спробуйте ще раз.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card className="space-y-4 p-5">
      <div className="flex items-center gap-2">
        <ClipboardCheck className="h-5 w-5 shrink-0 text-indigo-600" />
        <h2 className="font-bold text-stone-900">Перевірка рішення: що може піти не так?</h2>
      </div>
      <p className="text-sm text-stone-600">
        Перегляньте можливі логічні проблеми та питання для самоперевірки. Використовується останній код, збережений на сервері, а не незбережений текст редактора.
      </p>
      <Button type="button" variant="secondary" size="sm" disabled={busy} onClick={loadPreview}>
        {busy && !preview ? "Зачекайте…" : "Підготувати фрагмент"}
      </Button>
      {error && <p role="alert" className="rounded-lg bg-amber-50 p-3 text-sm text-amber-950">{error}</p>}
      {preview && (
        <div className="space-y-3 rounded-xl border border-stone-200 p-3">
          <p className="flex items-center gap-2 text-sm font-semibold text-stone-800">
            <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-700" /> Точні дані для AI
          </p>
          <p className="text-xs text-stone-600">
            Імена, коментарі, рядки та більшість чисел приховано. Номери рядків збережено. AI не бачить прихованих значень і не запускає код.
          </p>
          <pre className="max-h-56 overflow-auto rounded-lg bg-slate-950 p-3 text-xs text-slate-100">
            {preview.lines.map((line) => line.line + "  " + line.quote).join("\n") || "Немає видимих рядків"}
          </pre>
          <ul className="list-inside list-disc text-xs text-stone-700">
            {preview.criteria.map((criterion) => <li key={criterion.id}>{criterion.id}. {criterion.text}</li>)}
          </ul>
          {configured ? <>
            <p className="break-words text-xs text-stone-600">Обраний провайдер: {mentor.apiBaseUrl} · {mentor.model}</p>
            <Button type="button" size="sm" disabled={busy || preview.lines.length === 0 || preview.criteria.length === 0} onClick={requestReview}>
              {busy ? "AI переглядає…" : "Надіслати показаний фрагмент до мого AI"}
            </Button>
          </> : <p className="text-sm text-stone-600">Спочатку налаштуйте модель у <Link href="/settings" className="underline text-indigo-700">налаштуваннях</Link>.</p>}
        </div>
      )}
      {result && (
        <div className="space-y-3" aria-live="polite">
          <p className="text-sm font-semibold text-stone-800">Поради AI · не оцінка і не результат виконання</p>
          {result.findings.length === 0 ? <p className="text-sm text-stone-600">AI не повернув обґрунтованих зауважень. Це не підтверджує коректність; звірте критерії та запустіть перевірки.</p>
            : result.findings.map((finding, index) => (
              <div key={index} className="space-y-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-stone-900">
                <p className="font-semibold">Рядок {finding.line} · критерій {finding.criterion_id}</p>
                <code className="block whitespace-pre-wrap break-words text-xs">{finding.quote}</code>
                <p className="text-xs">{finding.criterion}</p>
                <p>{finding.question}</p>
              </div>
            ))}
        </div>
      )}
    </Card>
  );
}
