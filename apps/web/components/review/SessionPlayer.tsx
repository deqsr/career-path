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
    <section className="min-w-0 rounded-lg border border-border bg-surface-raised">
      <header className="border-b border-border px-4 py-3 sm:px-6 sm:py-4">
        <div className="flex items-start justify-between gap-2 sm:gap-4">
          <div className="min-w-0">
            <span className="text-sm font-semibold text-primary-ink">
              {snapshot.mode === "practice" ? t("Закріплення", "Practice") : t("Повторення", "Review")}
            </span>
            <h1 id="review-step-heading" tabIndex={-1} className="mt-1 [overflow-wrap:anywhere] rounded-sm text-xl font-bold leading-snug text-text-primary focus-visible:ring-2 focus-visible:ring-primary-focus sm:text-2xl">{step.source_label}</h1>
            <p className="mt-1 [overflow-wrap:anywhere] text-xs leading-relaxed text-text-muted sm:text-sm">{step.selection_reason} · {t("приблизно", "about")} {Math.ceil(step.estimated_seconds / 60)} {t("хв", "min")}</p>
          </div>
          <button type="button" onClick={onPause} disabled={busy || offline}
            className="min-h-11 shrink-0 rounded-lg border border-control-border bg-surface-raised px-3 py-2 text-sm font-semibold text-text-secondary hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-primary-focus disabled:opacity-50">
            {t("Пауза", "Pause")}
          </button>
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs font-medium tabular-nums text-text-secondary" role="status">
          <span>{t("Завдання", "Task")} {Math.min(snapshot.unique_answered_count + 1, snapshot.initial_count)} {t("з", "of")} {snapshot.initial_count}</span>
          <span>{snapshot.unique_answered_count} {t("опрацьовано", "processed")}{snapshot.retry_count > 0 && ` · ${snapshot.retry_count} ${t("повторів", "retries")}`}</span>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-surface-alt" role="progressbar" aria-label={t("Опрацьовані завдання", "Processed tasks")} aria-valuemin={0} aria-valuemax={100} aria-valuenow={snapshot.initial_count ? Math.round(snapshot.unique_answered_count / snapshot.initial_count * 100) : 0} aria-valuetext={t(`${snapshot.unique_answered_count} з ${snapshot.initial_count}`, `${snapshot.unique_answered_count} of ${snapshot.initial_count}`)}>
          <div className="h-full rounded-full bg-primary motion-safe:transition-all" style={{ width: `${snapshot.initial_count ? snapshot.unique_answered_count / snapshot.initial_count * 100 : 0}%` }} />
        </div>
      </header>
      <div className="space-y-4 px-4 py-4 sm:px-6 sm:py-6">
        <div>
          <p className="mb-2 text-sm font-semibold text-text-secondary">{t("Умова", "Prompt")}</p>
          <div tabIndex={0} role="region" aria-label={t("Умова", "Prompt")} className="min-w-0 max-w-full overflow-x-auto [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-primary-focus"><MarkdownView content={displayPrompt(step.prompt_markdown)} className="review-prompt !text-base sm:!text-lg" /></div>
        </div>
        <p className="border-l-2 border-primary-border pl-3 text-sm leading-relaxed text-text-secondary">
          <strong className="text-primary-ink">{t("Спочатку без зовнішньої допомоги.", "Start without outside help.")}</strong>{" "}
          {t("Сформулюйте відповідь або прогноз до перевірки.", "Formulate your answer or prediction before checking.")}
        </p>
        <RecallInput sessionId={snapshot.id} step={step} answer={answer} onChange={onChange} onSubmit={onSubmit}
          onDontRemember={onDontRemember} onSkip={onSkip} busy={busy} offline={offline}
          aiModel={aiModel} aiEndpoint={aiEndpoint} aiFallback={aiFallback} onSubmitAI={onSubmitAI} />
      </div>
    </section>
  );
}
