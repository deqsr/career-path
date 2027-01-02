"use client";

import { useState } from "react";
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

export function makePortfolioMarkdown(report: EvaluationDetail, includeRefs: boolean): string {
  const receipts = portfolioEvidence(report);
  const date = new Date(report.created_at);
  const dated = Number.isNaN(date.getTime()) ? "" : ` · ${date.toISOString().slice(0, 10)}`;
  const strengths = receipts.filter(item => item.result === "правильно");
  const gaps = receipts.filter(item => item.result !== "правильно");
  const rows = (items: Receipt[]) => items.length
    ? items.map(item => `- ${md(item.topic)} — ${item.result}${item.criteria ? `; критерії: ${md(item.criteria)}` : ""}${includeRefs ? ` (спроба ${md(item.id)})` : ""}`).join("\n")
    : "- Немає даних у цьому зрізі.";
  const focus = gaps[0] ?? strengths[0];
  return [
    "# Навчальне портфоліо · Career Path" + dated,
    "Вибрані перевірені самостійні спроби з навчального звіту. Це приклади спостережуваних відповідей, не сертифікація і не оцінка готовності до роботи.",
    "## Що вдалося\n" + rows(strengths),
    "## Що потребує перевірки\n" + rows(gaps),
    "## Наступний експеримент\n" + (focus
      ? `- Тема: ${md(focus.topic)}.\n- Сформулювати критерії приймання для нового прикладу.\n- Без підказок передбачити результат, потім перевірити його виконанням.\n- Записати очікуване, фактичне та що потрібно виправити.`
      : "- Даних недостатньо; спочатку виконати перевірене повторення без підказки."),
    "Цей файл створено учнем для перегляду та обміну. Він не підтверджує авторство, досвід роботи чи особу.",
  ].join("\n\n") + "\n";
}

export function PortfolioEvidenceExport({ report }: { report: EvaluationDetail }) {
  const [includeRefs, setIncludeRefs] = useState(false);
  const [draft, setDraft] = useState(() => makePortfolioMarkdown(report, false));
  const [status, setStatus] = useState("");
  const generate = () => {
    setDraft(makePortfolioMarkdown(report, includeRefs));
    setStatus("Чернетку оновлено.");
  };
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(draft);
      setStatus("Скопійовано. Файл нікуди не надіслано.");
    } catch {
      setStatus("Не вдалося скопіювати. Виділи текст у полі й скопіюй вручну.");
    }
  };
  if (portfolioEvidence(report).length === 0) return null;
  return (
    <Card className="space-y-4 p-5">
      <h2 className="text-xl font-semibold">Портфоліо: докази навичок</h2>
      <p className="text-sm text-stone-600">Підготуй короткий Markdown-звіт для співбесіди або власного портфоліо. За замовчуванням він не містить ідентифікаторів, приватних нотаток, відповідей або коду. Переглянь і зміни текст перед публікацією.</p>
      <label className="flex items-start gap-2 text-sm">
        <input type="checkbox" checked={includeRefs} onChange={event => setIncludeRefs(event.target.checked)} />
        <span>Додати внутрішні посилання-ідентифікатори спроб (не публічні URL). Застосуй через «Оновити чернетку».</span>
      </label>
      <label className="block text-sm font-medium">Текст для обміну (можна редагувати)
        <textarea rows={12} value={draft} onChange={event => setDraft(event.target.value)} className="mt-2 block w-full rounded-xl border border-stone-300 p-3 font-mono text-sm" />
      </label>
      <div className="flex flex-wrap gap-2">
        <Button onClick={copy} disabled={!draft.trim()}>Скопіювати Markdown</Button>
        <Button variant="secondary" onClick={generate}>Оновити чернетку</Button>
      </div>
      <p className="text-xs text-stone-500" role="status">{status || "Редагування стосується лише експортованої чернетки. Звіт і показники залишаються без змін."}</p>
    </Card>
  );
}
