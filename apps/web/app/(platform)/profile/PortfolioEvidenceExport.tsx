"use client";

import { useTranslation } from "@/lib/i18n";

import { useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import type { EvaluationDetail } from "@/lib/types";

type Receipt = { topic: string; result: string; id: string; criteria: string };

export function portfolioEvidence(report: EvaluationDetail): Receipt[] {
  // Parse only the known server-authored citation format. Never use the full
  // report: it may contain personal comments and model-generated text.
  if (report.version_title !== "Звіт за перевіреними спробами") return [];
  const candidates = [
    ...report.strengths.map(item => item.evidence ?? ""),
    ...report.bottlenecks.map(item => item.desc),
  ];
  // The full report may have more receipts, but also contains private notes.
  // Limit this export to the structured strength/gap fields.
  const receipts = new Map<string, Receipt>();
  for (const value of candidates) {
    const match = value.match(/^([^\r\n]+): (правильно|частково правильно|неправильно) \(спроба ([\w-]+)(?:; критерії: ([\w.=-]+(?:, [\w.=-]+)*))?\)$/u);
    if (!match) continue;
    const [, topic, result, id, criteria = ""] = match;
    // Keep account identifiers, URLs and raw markup out of the generated draft.
    if (/@|https?:|www\.|[<>]|\x60/u.test(topic)) continue;
    receipts.set(id, { topic, result, id, criteria });
  }
  return Array.from(receipts.values());
}

const md = (text: string) => text.replace(/[\\*_[\]#|]/g, char => "\\" + char);

export function makePortfolioMarkdown(report: EvaluationDetail, includeRefs: boolean, locale: "uk" | "en" = "uk"): string {
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const resultEn: Record<string, string> = { "правильно": "correct", "частково правильно": "partially correct", "неправильно": "incorrect" };
  const receipts = portfolioEvidence(report);
  const date = new Date(report.created_at);
  const dated = Number.isNaN(date.getTime()) ? "" : ` · ${date.toISOString().slice(0, 10)}`;
  const strengths = receipts.filter(item => item.result === "правильно");
  const gaps = receipts.filter(item => item.result !== "правильно");
  const rows = (items: Receipt[]) => items.length
    ? items.map(item => `- ${md(item.topic)} — ${locale === "en" ? resultEn[item.result] ?? item.result : item.result}${item.criteria ? `; ${t("критерії", "criteria")}: ${md(item.criteria)}` : ""}${includeRefs ? ` (${t("спроба", "attempt")} ${md(item.id)})` : ""}`).join("\n")
    : t("- Немає даних у цьому зрізі.", "- No observations in this snapshot.");
  const focus = gaps[0] ?? strengths[0];
  return [
    t("# Навчальне портфоліо · Career Path", "# Learning portfolio · Career Path") + dated,
    t("Вибрані перевірені самостійні спроби з навчального звіту. Це приклади спостережуваних відповідей, не сертифікація і не оцінка готовності до роботи.", "Selected independently verified attempts from the learning report. These are observed responses, not certification or a job-readiness rating. Topic names remain in their original language."),
    t("## Що вдалося\n", "## What worked\n") + rows(strengths),
    t("## Що потребує перевірки\n", "## What needs verification\n") + rows(gaps),
    t("## Наступний експеримент\n", "## Next experiment\n") + (focus
      ? t(`- Тема: ${md(focus.topic)}.\n- Сформулювати критерії приймання для нового прикладу.\n- Без підказок передбачити результат, потім перевірити його виконанням.\n- Записати очікуване, фактичне та що потрібно виправити.`, `- Topic: ${md(focus.topic)}.\n- Define acceptance criteria for a new example.\n- Predict the result without hints, then verify it by executing the example.\n- Record the expected and observed results and what remains to fix.`)
      : t("- Даних недостатньо; спочатку виконати перевірене повторення без підказки.", "- Insufficient evidence; complete a verified review without hints first.")),
    t("Цей файл створено учнем для перегляду та обміну. Він не підтверджує авторство, досвід роботи чи особу.", "This file is learner-created for review and sharing. It does not verify authorship, work experience or identity."),
  ].join("\n\n") + "\n";
}

type DraftState = { includeRefs: boolean; editedDraft: string | null };

export function PortfolioEvidenceExport({ report, draftState, onDraftStateChange }: { report: EvaluationDetail; draftState: DraftState; onDraftStateChange: (state: DraftState) => void }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const { includeRefs, editedDraft } = draftState;
  const setIncludeRefs = (value: boolean) => onDraftStateChange({ ...draftState, includeRefs: value });
  const setDraft = (value: string) => onDraftStateChange({ ...draftState, editedDraft: value });
  const draft = editedDraft ?? makePortfolioMarkdown(report, false, locale);
  const [status, setStatus] = useState<{ kind: "updated" | "copied" | "failed"; draft: string } | null>(null);
  const displayStatus = status?.draft === draft ? status.kind : "";
  const field = useRef<HTMLTextAreaElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const copyVersion = useRef(0);
  const generate = () => {
    copyVersion.current += 1;
    const next = makePortfolioMarkdown(report, includeRefs, locale);
    setDraft(next);
    setStatus({ kind: "updated", draft: next });
    field.current?.focus();
  };
  const copy = async () => {
    const version = ++copyVersion.current;
    try {
      await navigator.clipboard.writeText(draft);
      if (version === copyVersion.current) setStatus({ kind: "copied", draft });
    } catch {
      const textarea = field.current;
      if (version !== copyVersion.current || !textarea || textarea.value !== draft) return;
      if (document.activeElement === copyButton.current || document.activeElement === document.body) {
        textarea.focus();
        textarea.select();
      }
      setStatus({ kind: "failed", draft });
    }
  };
  if (portfolioEvidence(report).length === 0) return null;
  return (
    <Card className="min-w-0 space-y-4 p-3 sm:p-5">
      <h2 className="text-xl font-semibold">{t("Портфоліо: докази навичок", "Portfolio: evidence of skills")}</h2>
      <p className="text-sm text-stone-600">{t("Підготуй короткий Markdown-звіт для співбесіди або власного портфоліо. За замовчуванням він не містить ідентифікаторів, приватних нотаток, відповідей або коду. Переглянь і зміни текст перед публікацією.", "Prepare a short Markdown report for an interview or personal portfolio. By default it contains no identifiers, private notes, answers or code. Review and edit before sharing.")}</p>
      <p className="text-xs text-stone-500">{t("Назви тем залишаються мовою оригіналу. Онови чернетку для нової мови; відредагований текст не змінюється автоматично.", "Topic names remain in the original language. Regenerate for a new language; edited text never changes automatically.")}</p>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-indigo-600" checked={includeRefs} onChange={event => setIncludeRefs(event.target.checked)} />
        <span>{t("Додати внутрішні посилання-ідентифікатори спроб (не публічні URL). Застосуй через «Оновити чернетку».", "Include internal attempt IDs (not public URLs). Apply using Regenerate draft.")}</span>
      </label>
      <label className="block text-sm font-medium">{t("Текст для обміну (можна редагувати)", "Shareable text (editable)")}
        <textarea ref={field} rows={12} value={draft} onChange={event => { copyVersion.current += 1; setStatus(null); setDraft(event.target.value); }} className="mt-2 block w-full min-w-0 max-w-full resize-y rounded-xl border border-stone-300 p-3 font-mono text-sm focus-visible:ring-2 focus-visible:ring-indigo-500" />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button type="button" ref={copyButton} className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={copy} disabled={!draft.trim()}>{t("Скопіювати Markdown", "Copy Markdown")}</Button>
        <Button type="button" variant="secondary" className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={() => { if (editedDraft !== null && !window.confirm(t("Замінити відредагований текст новою чернеткою?", "Replace your edited text with a fresh draft?"))) return; generate(); }}>{t("Оновити чернетку", "Regenerate draft")}</Button>
      </div>
      <p className="text-xs text-stone-500" role="status" aria-atomic="true">{displayStatus === "updated" ? t("Чернетку оновлено.", "Draft regenerated.") : displayStatus === "copied" ? t("Скопійовано. Файл нікуди не надіслано.", "Copied. Nothing was sent.") : displayStatus === "failed" ? t("Не вдалося скопіювати. Виділи текст у полі й скопіюй вручну.", "Could not copy. Select and copy the text manually.") : t("Редагування стосується лише експортованої чернетки. Звіт і показники залишаються без змін.", "Edits affect the export draft only, not the report or metrics.")}</p>
    </Card>
  );
}
