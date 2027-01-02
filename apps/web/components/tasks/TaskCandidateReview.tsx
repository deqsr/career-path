"use client";

import * as React from "react";
import { useTranslation } from "@/lib/i18n";
import { describeCodeLine } from "./computeTaskCodeDiff";
import { canRestoreCandidate, isCurrentCandidate, MAX_CANDIDATE_LENGTH, reviewTaskCandidate, type CandidatePreview, type CandidateRestore } from "./candidateReview";

export function TaskCandidateReview({ taskId, code, sessionCurrent, busy, onApply }: {
  taskId: string; code: string; sessionCurrent: () => boolean; busy: boolean;
  onApply: (expected: string, next: string) => boolean;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [candidate, setCandidate] = React.useState("");
  const [tooLarge, setTooLarge] = React.useState(false);
  const [preview, setPreview] = React.useState<CandidatePreview | null>(null);
  const [restore, setRestore] = React.useState<CandidateRestore | null>(null);
  const [status, setStatus] = React.useState<{ kind: "idle" | "applied" | "restored" | "changed"; code?: string }>({ kind: "idle" });
  React.useLayoutEffect(() => {
    setCandidate(""); setTooLarge(false); setPreview(null); setRestore(null); setStatus({ kind: "idle" });
  }, [taskId, sessionCurrent]);
  React.useLayoutEffect(() => {
    // A different editor revision invalidates the comparison and one-step undo.
    setPreview(previous => previous?.base === code ? previous : null);
    setRestore(previous => previous?.after === code ? previous : null);
    setStatus(previous => previous.code !== undefined && previous.code !== code ? { kind: "idle" } : previous);
  }, [code]);
  const current = !tooLarge && preview?.base === code && preview.candidate === candidate ? preview : null;
  const restorable = canRestoreCandidate(restore, code);
  const visibleStatus = status.code === undefined || status.code === code ? status.kind : "idle";
  const compare = () => {
    if (!sessionCurrent() || tooLarge) return;
    setPreview(reviewTaskCandidate(code, candidate)); setStatus({ kind: "idle" });
  };
  const apply = () => {
    if (!sessionCurrent() || busy || tooLarge || !isCurrentCandidate(preview, code, candidate)) return;
    const before = preview.base, after = preview.candidate;
    if (after === "" && !window.confirm(t("Замінити весь поточний код порожнім текстом?", "Replace all current code with an empty candidate?"))) return;
    if (!onApply(before, after)) { setPreview(null); setStatus({ kind: "changed" }); return; }
    setRestore({ before, after });
    setPreview(null); setStatus({ kind: "applied", code: after });
  };
  const undo = () => {
    if (!sessionCurrent() || busy || !canRestoreCandidate(restore, code)) return;
    if (!onApply(restore.after, restore.before)) { setRestore(null); setStatus({ kind: "changed" }); return; }
    setRestore(null); setPreview(null); setStatus({ kind: "restored", code: restore.before });
  };

  if (!sessionCurrent()) return null;
  return <details className="space-y-3 border-t border-stone-800 bg-[#252526] px-3 py-3 text-sm text-stone-200">
    <summary className="cursor-pointer min-h-11 py-2 font-semibold">{t("Перевірити вставлений AI-код перед застосуванням", "Review pasted AI code before applying")}</summary>
    <p className="text-xs text-stone-300">{t("Вставте запропонований код і порівняйте з поточним редактором, не зі стартовим шаблоном. Зміни лише локальні, без запуску, надсилання або перевірки правильності.", "Paste suggested code and compare it with your current editor, not the starter. Changes are local only: nothing executes, is sent, or is verified.")}</p>
    <label className="block text-xs text-stone-300">{t("Код-кандидат (до 60 000 символів)", "Candidate code (up to 60,000 characters)")}
      <textarea value={candidate} rows={6} spellCheck={false} onChange={event => {
        if (!sessionCurrent()) return;
        setPreview(null); setStatus({ kind: "idle" });
        const value = event.target.value;
        if (value.length > MAX_CANDIDATE_LENGTH) { setTooLarge(true); return; }
        setTooLarge(false); setCandidate(value);
      }} className="mt-1 w-full rounded-lg border border-stone-600 bg-[#18181b] p-2 font-mono text-xs text-stone-100" />
    </label>
    {tooLarge && <p role="alert" className="text-xs text-amber-200">{t("Текст завеликий; вставлення відхилено повністю, попередній кандидат не змінено. Введіть менший фрагмент.", "Too large; the paste was rejected in full and the previous candidate is unchanged. Enter a smaller candidate.")}</p>}
    <button type="button" disabled={tooLarge} onClick={compare} className="min-h-11 rounded-lg border border-stone-500 px-3 py-2 font-semibold disabled:opacity-50">{t("Порівняти з редактором", "Compare with editor")}</button>
    {current?.diff.kind === "same" && <p role="status" className="text-xs">{t("Текст ідентичний поточному редактору.", "The candidate is identical to the current editor.")}</p>}
    {current?.diff.kind === "too-large" && <p role="status" className="text-xs text-amber-200">{t("Порівняння завелике; застосування недоступне. Перевірте менший фрагмент.", "Comparison too large; apply is unavailable. Review a smaller candidate.")}</p>}
    {current?.diff.kind === "changed" && <div className="space-y-2">
      <p className="font-mono text-xs">+{current.diff.added} / −{current.diff.removed} {t("рядків", "lines")}</p>
      {current.candidate === "" && <p role="alert" className="text-xs text-amber-200">{t("Порожній кандидат очистить редактор.", "An empty candidate will clear the editor.")}</p>}
      {current.diff.added + current.diff.removed > current.diff.lines.length && <p className="text-xs text-amber-200">{t("Показано лише перші змінені рядки.", "Only the first changed lines are shown.")}</p>}
      <div tabIndex={0} role="region" aria-label={t("Зміни кандидата", "Candidate changes")} className="max-h-64 overflow-auto rounded-lg border border-stone-600 font-mono text-xs">
        {current.diff.lines.map((line, i) => {
          const { text, ending } = describeCodeLine(line.value);
          return <div key={i} className={`flex min-w-fit gap-2 px-2 py-1 ${line.kind === "added" ? "bg-emerald-950 text-emerald-200" : "bg-rose-950 text-rose-200"}`}>
            <span className="shrink-0">{line.kind === "added" ? "+" : "−"}{line.line}</span>
            <code className="whitespace-pre">{text || "\u00a0"}</code><span className="shrink-0 text-stone-400">[{ending}]</span>
          </div>;
        })}
      </div>
      <button type="button" disabled={busy} onClick={apply} className="min-h-11 rounded-lg bg-indigo-700 px-3 py-2 font-semibold text-white disabled:opacity-50">{t("Замінити редактор кандидатом", "Replace editor with candidate")}</button>
    </div>}
    {restorable && <button type="button" disabled={busy} onClick={undo} className="min-h-11 rounded-lg border border-stone-500 px-3 py-2 font-semibold disabled:opacity-50">{t("Відновити попередній код", "Restore previous code")}</button>}
    {visibleStatus !== "idle" && <p role="status" className="text-xs text-stone-300">
      {visibleStatus === "applied" ? t("Кандидат у редакторі. Код не запускався.", "Candidate is in the editor. No code was run.") :
        visibleStatus === "restored" ? t("Попередній код відновлено.", "Previous code restored.") :
        t("Редактор змінився; порівняйте ще раз.", "Editor changed; compare again.")}
    </p>}
  </details>;
}
