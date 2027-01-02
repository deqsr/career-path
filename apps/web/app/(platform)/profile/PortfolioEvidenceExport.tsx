"use client";

import { useTranslation } from "@/lib/i18n";
import Link from "next/link";

import { useId, useRef, useState } from "react";
import { Card } from "@/components/ui/Card";
import { Button } from "@/components/ui/Button";
import type { EvaluationDetail } from "@/lib/types";

type Receipt = { topic: string; result: string; id: string; criteria: string };
const resultEn: Record<string, string> = { "правильно": "correct", "частково правильно": "partially correct", "неправильно": "incorrect" };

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

type Claim = "overreach" | "bounded" | "dismiss";

function PortfolioInterviewRehearsal({ receipts, english }: { receipts: Receipt[]; english: boolean }) {
  const t = (uk: string, en: string) => english ? en : uk;
  const [index, setIndex] = useState(0);
  const [choice, setChoice] = useState<Claim | null>(null);
  const [compared, setCompared] = useState(false);
  const group = useId();
  const receipt = receipts[index] ?? receipts[0];
  if (!receipt) return null;
  // The only claim-specific input is a structured citation already present in
  // this saved report, never the learner's editable export or AI narrative.
  const boundedClaim = receipt.result === "правильно"
    ? t("Ця самостійна перевірена відповідь правильна. Для твердження про перенесення навички потрібен інший приклад.", "My independently verified course answer was correct. I need a different example before claiming transfer.")
    : receipt.result === "частково правильно"
      ? t("Ця самостійна перевірена відповідь частково правильна. Мені потрібно з'ясувати, що ще не підтверджено, і перевірити інший приклад.", "My independently verified course answer was partly correct. I need to explain what remains unconfirmed and test a different example.")
      : t("Ця самостійна перевірена відповідь неправильна. Це конкретна прогалина для повторної перевірки, а не оцінка моїх загальних здібностей.", "My independently verified course answer was incorrect. This identifies a gap to revisit, not my overall ability.");
  const choices: { id: Claim; text: string }[] = [
    { id: "overreach", text: t("Цей звіт доводить, що я готовий застосовувати навичку у виробничому середовищі.", "This report proves I am production-ready for this skill.") },
    { id: "bounded", text: boundedClaim },
    { id: "dismiss", text: t("Оскільки це навчальна вправа, вона нічого не говорить про мою відповідь.", "A course exercise tells us nothing about my answer.") },
  ];
  return (
    <details className="min-w-0 rounded-xl border border-indigo-200 bg-indigo-50/50 p-3">
      <summary className="min-h-11 cursor-pointer py-2 font-semibold text-indigo-900 focus-visible:ring-2 focus-visible:ring-indigo-500">
        {t("Потренуй пояснення доказів для співбесіди", "Rehearse an evidence-based interview explanation")}
      </summary>
      <div className="mt-2 min-w-0 space-y-3 text-sm text-stone-800">
        <p>{t("На співбесіді можуть попросити обґрунтувати твердження про навичку. Обери одну реальну спробу з цього збереженого звіту й поясни, що саме вона підтверджує.", "An interviewer may ask you to justify a skill claim. Choose one cited attempt from this saved report and explain exactly what it supports.")}</p>
        <label className="block font-medium">
          {t("Обери цитовану спробу", "Choose a cited attempt")}
          <select value={index} onChange={event => { setIndex(Number(event.target.value)); setChoice(null); setCompared(false); }}
            className="mt-1 block min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-300 bg-white px-2 text-sm focus-visible:ring-2 focus-visible:ring-indigo-500">
            {receipts.map((item, position) => <option key={item.id} value={position}>{position + 1} · {item.topic}</option>)}
          </select>
        </label>
        <dl className="min-w-0 space-y-2 rounded-lg border border-indigo-100 bg-white p-3 [overflow-wrap:anywhere]">
          <div><dt className="text-xs text-stone-600">{t("Спостережуваний вердикт однієї спроби", "Observed verdict for one attempt")}</dt>
            <dd className="font-semibold">{english ? resultEn[receipt.result] : receipt.result}</dd></div>
          <div><dt className="text-xs text-stone-600">{t("Коди критеріїв у цитаті", "Cited criterion codes")}</dt>
            <dd className="font-mono text-xs">{receipt.criteria || t("У цьому зрізі не цитуються коди критеріїв.", "No criterion codes cited in this snapshot.")}</dd></div>
        </dl>
        <fieldset className="min-w-0 space-y-2">
          <legend className="mb-1 font-semibold">{t("Яке твердження ти можеш обґрунтувати лише цією цитатою?", "Which statement can you defend from this citation alone?")}</legend>
          {choices.map(item => <label key={item.id} className="flex min-h-11 items-start gap-2 rounded-lg border border-stone-200 bg-white p-2.5 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-indigo-500">
            <input type="radio" name={group} checked={choice === item.id} onChange={() => { setChoice(item.id); setCompared(false); }}
              className="mt-1 size-5 shrink-0 accent-indigo-600" />
            <span className="min-w-0 [overflow-wrap:anywhere]">{item.text}</span>
          </label>)}
        </fieldset>
        <Button type="button" variant="secondary" className="min-h-11 h-auto max-w-full whitespace-normal py-2" disabled={choice === null} onClick={() => setCompared(true)}>
          {t("Зіставити з цитатою", "Compare with receipt")}
        </Button>
        {compared && choice && <div role="status" aria-atomic="true" className="space-y-2 rounded-lg border border-indigo-200 bg-white p-3">
          <p className="font-semibold">{choice === "bounded"
            ? t("Це формулювання не виходить за межі спостереження.", "This wording stays within the observation.")
            : choice === "overreach" ? t("Це виходить за межі спостереження. Одна відповідь не підтверджує готовність до виробничих задач.", "This goes beyond the observation. One answer does not establish production readiness.")
              : t("Навчальна спроба все ж фіксує результат конкретної відповіді, але не загальний рівень навички.", "A course attempt still documents the result of one answer, not your overall skill.")}</p>
          <p>{t("Обґрунтоване формулювання:", "Defensible wording:")} {boundedClaim}</p>
          <p className="font-semibold">{t("Наступне запитання співбесіди — поясни вголос", "Interviewer follow-up — explain aloud")}</p>
          <p>{t("Що перевірялося, який результат зафіксовано і чого цитата не підтверджує? Назви інший вхід або ситуацію, передбач результат і поясни, яка перевірка змусить тебе переглянути прогноз. Не вигадуй відсутні критерії або робочий досвід.", "What was checked, what was observed, and what does this citation not establish? Name a different input or situation, predict the result, and explain which check would make you revise that prediction. Don't invent missing criteria or work experience.")}</p>
        </div>}
        <p className="text-xs text-stone-600">{t("Це локальна репетиція формулювання, не оцінка твоєї відповіді, не новий доказ і не сертифікація. Нічого не надсилається й не додається до показників.", "This is a local wording rehearsal, not an assessment of your answer, new evidence or certification. Nothing is sent or added to your metrics.")}</p>
      </div>
    </details>
  );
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
  const receipts = portfolioEvidence(report);
  if (receipts.length === 0) return (
    <Card className="min-w-0 space-y-3 p-3 sm:p-5">
      <h2 className="text-xl font-semibold">{t("Портфоліо: докази навичок", "Portfolio: evidence of skills")}</h2>
      <p className="text-sm text-stone-600">{t("У цьому зрізі немає придатних цитат спроб для портфоліо. Пройди перевірене повторення й сформуй новий звіт перед репетицією твердження про навичку. Рівень знань із цього не визначаємо.", "This snapshot has no usable cited attempts for a portfolio. Complete a verified review and generate a new snapshot before rehearsing a skill claim. No skill level is inferred.")}</p>
      <Link href="/reviews" className="inline-flex min-h-11 items-center text-sm font-semibold text-indigo-700 underline focus-visible:ring-2 focus-visible:ring-indigo-500">{t("Зібрати докази в повторенні", "Collect evidence in Reviews")}</Link>
    </Card>
  );
  return (
    <Card className="min-w-0 space-y-4 p-3 sm:p-5">
      <h2 className="text-xl font-semibold">{t("Портфоліо: докази навичок", "Portfolio: evidence of skills")}</h2>
      <p className="text-sm text-stone-600">{t("Підготуй короткий Markdown-звіт для співбесіди або власного портфоліо. За замовчуванням він не містить ідентифікаторів, приватних нотаток, відповідей або коду. Переглянь і зміни текст перед публікацією.", "Prepare a short Markdown report for an interview or personal portfolio. By default it contains no identifiers, private notes, answers or code. Review and edit before sharing.")}</p>
      <p className="text-xs text-stone-500">{t("Назви тем залишаються мовою оригіналу. Онови чернетку для нової мови; відредагований текст не змінюється автоматично.", "Topic names remain in the original language. Regenerate for a new language; edited text never changes automatically.")}</p>
      <PortfolioInterviewRehearsal receipts={receipts} english={locale === "en"} />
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
