"use client";

import type { RetentionAnswer, RetentionStep, RetentionSnapshot } from "@/lib/types";
import { RecallInput } from "@/components/review/RecallInput";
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

export function SessionPlayer({ snapshot, step, answer, busy, effort, onEffortChange, onChange, onSubmit,
                                onDontRemember, onSkip, onPause }: {
  snapshot: RetentionSnapshot; step: RetentionStep; answer: RetentionAnswer | null;
  busy: boolean; onChange: (value: RetentionAnswer | null) => void;
  effort: "hard" | "good" | "easy"; onEffortChange: (value: "hard" | "good" | "easy") => void;
  onSubmit: () => void; onDontRemember: () => void; onSkip: () => void; onPause: () => void;
}) {
  return (
    <section className="overflow-hidden rounded-[28px] border border-stone-200 bg-white shadow-[0_16px_48px_-28px_rgba(28,25,23,0.35)]">
      <div className="border-b border-stone-100 bg-gradient-to-r from-indigo-50/80 via-white to-white px-5 py-5 sm:px-8">
        <div className="flex items-start justify-between gap-4">
          <div className="min-w-0 space-y-2">
            <span className="inline-flex rounded-full border border-indigo-200 bg-white px-2.5 py-1 text-[11px] font-bold uppercase tracking-wide text-indigo-700">
              {snapshot.mode === "practice" ? "Закріплення" : "Повторення"}
            </span>
            <h1 className="text-lg font-bold leading-snug text-stone-950 sm:text-xl">{step.source_label}</h1>
            <p className="text-xs text-stone-500 sm:text-sm">{step.selection_reason} · приблизно {Math.ceil(step.estimated_seconds / 60)} хв</p>
          </div>
          <button type="button" onClick={onPause} disabled={busy}
            className="shrink-0 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-sm font-semibold text-stone-700 shadow-sm transition hover:bg-stone-50 disabled:opacity-50">
            Пауза
          </button>
        </div>
        <div className="mt-5 flex items-center justify-between text-xs font-medium text-stone-600" role="status">
          <span>Завдання {Math.min(snapshot.unique_answered_count + 1, snapshot.initial_count)} з {snapshot.initial_count}</span>
          <span>{snapshot.unique_answered_count} опрацьовано{snapshot.retry_count > 0 && ` · ${snapshot.retry_count} повторів`}</span>
        </div>
        <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-stone-200" aria-hidden="true">
          <div className="h-full rounded-full bg-indigo-600 transition-all" style={{ width: `${snapshot.initial_count ? snapshot.unique_answered_count / snapshot.initial_count * 100 : 0}%` }} />
        </div>
      </div>
      <div className="space-y-7 px-5 py-6 sm:px-8 sm:py-8">
        <div>
          <p className="mb-3 text-[11px] font-bold uppercase tracking-[0.14em] text-indigo-700">Умова</p>
          <MarkdownView content={displayPrompt(step.prompt_markdown)} className="review-prompt !text-base sm:!text-lg" />
        </div>
        <div className="rounded-2xl border border-stone-200 bg-stone-50/70 p-4 sm:p-5">
          <p className="mb-3 text-sm font-semibold text-stone-800">Наскільки складно було пригадати?</p>
          <div className="flex flex-wrap gap-2" role="group" aria-label="Складність пригадування">
            {([['hard', 'Складно'], ['good', 'Звично'], ['easy', 'Легко']] as const).map(([value, label]) =>
              <button key={value} type="button" onClick={() => onEffortChange(value)} aria-pressed={effort === value}
                className={`rounded-full border px-4 py-1.5 text-sm font-semibold transition ${effort === value
                  ? "border-indigo-600 bg-indigo-600 text-white shadow-sm" : "border-stone-200 bg-white text-stone-700 hover:border-indigo-300"}`}>
                {label}
              </button>)}
          </div>
        </div>
        <RecallInput sessionId={snapshot.id} step={step} answer={answer} onChange={onChange} onSubmit={onSubmit}
          onDontRemember={onDontRemember} onSkip={onSkip} busy={busy} />
      </div>
    </section>
  );
}
