"use client";

import { useTranslation } from "@/lib/i18n";

import type { RetentionAnswer, RetentionStep, RetentionSnapshot } from "@/lib/types";
import { RecallInput } from "@/components/review/RecallInput";
import type { ReviewAiConsent } from "@/components/review/aiConsent";
import { MarkdownView } from "@/components/ui/MarkdownView";

function displayPrompt(markdown: string): string {
  const opening = markdown.indexOf("```");
  const closing = markdown.lastIndexOf("```");
  if (opening < 0 || closing <= opening) return markdown;
  const before = markdown.slice(0, opening).trim();
  const fenced = markdown.slice(opening + 3, closing).trim();
  const match = fenced.match(/^([a-zA-Z0-9_+-]+)\s+([\s\S]+)$/);
  const language = match?.[1] ?? "python";
  const code = (match?.[2] ?? fenced).trim();
  const after = markdown.slice(closing + 3).trim();
  return `${before}\n\n\`\`\`${language}\n${code}\n\`\`\`${after ? `\n\n${after}` : ""}`;
}

export function SessionPlayer({ snapshot, step, answer, busy, offline = false, onChange, onSubmit,
                                onDontRemember, onSkip, onPause, aiModel, aiEndpoint, aiFallback, onSubmitAI }: {
  snapshot: RetentionSnapshot; step: RetentionStep; answer: RetentionAnswer | null;
  busy: boolean; offline?: boolean; onChange: (value: RetentionAnswer | null) => void;
  aiModel?: string | null; aiEndpoint?: string | null; aiFallback?: string | null; onSubmitAI?: (preview: ReviewAiConsent) => void;
  onSubmit: () => void; onDontRemember: () => void; onSkip: () => void; onPause: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  return (
    <section className="min-w-0 overflow-hidden rounded-[28px] border border-stone-200 bg-white shadow-[0_16px_48px_-28px_rgba(28,25,23,0.35)]">
      <div className="border-b border-stone-100 bg-gradient-to-r from-indigo-50/80 via-white to-white px-3 py-4 sm:px-8">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-indigo-700">
              {snapshot.mode === "practice" ? t("Закріплення", "Practice") : t("Повторення", "Review")}
            </span>
            <h1 id="review-step-heading" tabIndex={-1} className="[overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-indigo-500 text-lg font-bold leading-snug text-stone-950 sm:text-xl">{step.source_label}</h1>
            <p className="[overflow-wrap:anywhere] text-xs text-stone-500 sm:text-sm">{step.selection_reason} · {t("приблизно", "about")} {Math.ceil(step.estimated_seconds / 60)} {t("хв", "min")}</p>
          </div>
          <button type="button" onClick={onPause} disabled={busy || offline}
            className="min-h-11 max-w-full rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 shadow-sm transition hover:bg-stone-50 disabled:opacity-50">
            {t("Пауза", "Pause")}
          </button>
        </div>
        <div className="mt-5 flex flex-wrap items-center justify-between gap-2 text-xs font-medium text-stone-600" role="status">
          <span>{t("Завдання", "Task")} {Math.min(snapshot.unique_answered_count + 1, snapshot.initial_count)} {t("з", "of")} {snapshot.initial_count}</span>
          <span>{snapshot.unique_answered_count} {t("опрацьовано", "processed")}{snapshot.retry_count > 0 && ` · ${snapshot.retry_count} ${t("повторів", "retries")}`}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200" role="progressbar" aria-label={t("Опрацьовані завдання", "Processed tasks")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={snapshot.initial_count ? Math.round(snapshot.unique_answered_count / snapshot.initial_count * 100) : 0} aria-valuetext={t(`${snapshot.unique_answered_count} з ${snapshot.initial_count}`, `${snapshot.unique_answered_count} of ${snapshot.initial_count}`)}>
          <div className="h-full rounded-full bg-indigo-600 motion-safe:transition-all" style={{ width: `${snapshot.initial_count ? snapshot.unique_answered_count / snapshot.initial_count * 100 : 0}%` }} />
        </div>
      </div>
      <div className="space-y-7 px-3 py-4 sm:px-8 sm:py-8">
        <div>
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-700">{t("Умова", "Prompt")}</p>
          <div tabIndex={0} role="region" aria-label={t("Умова", "Prompt")} className="min-w-0 max-w-full overflow-x-auto [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-indigo-500"><MarkdownView content={displayPrompt(step.prompt_markdown)} className="review-prompt !text-base sm:!text-lg" /></div>
        </div>
        <aside className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-3 text-sm leading-relaxed text-stone-700">
          <strong className="text-indigo-950">{t("Спочатку без зовнішньої допомоги.", "Start without outside help.")}</strong>{" "}
          {t("Сформулюйте відповідь або передбачте поведінку коду до перевірки.", "Formulate your answer or predict the code behavior before checking.")}
          {t("Якщо не згадали, оберіть відповідну дію; після пояснення спробуйте новий приклад.", "If you cannot recall, choose that action; try a new example after the explanation.")}
          {t("Самоперевірка та правильна відповідь після допомоги не є самостійним підтвердженням знань.", "Self-checks and correct answers after help do not establish independent knowledge.")}
        </aside>
        <RecallInput sessionId={snapshot.id} step={step} answer={answer} onChange={onChange} onSubmit={onSubmit}
          onDontRemember={onDontRemember} onSkip={onSkip} busy={busy} offline={offline}
          aiModel={aiModel} aiEndpoint={aiEndpoint} aiFallback={aiFallback} onSubmitAI={onSubmitAI} />
      </div>
    </section>
  );
}
