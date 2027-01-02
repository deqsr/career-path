"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { modelFailureMessage, type ModelFailure } from "./modelTestFailure";

type RubricItem = { id: string; description: string };
type Case = { case_id: string; rubric: RubricItem[] };
type Observation = {
  caseId: string;
  model: string;
  revision: number;
  failed?: ModelFailure;
  result?: { checks: { id: string; met: boolean }[]; server_elapsed_ms?: number };
};
type Props = {
  cases: Case[];
  models: string[];
  entries: Observation[];
  revision: number;
  busy: boolean;
  english: boolean;
  caseLabel: (id: string, english: boolean) => string;
  rubricLabel: (id: string, item: RubricItem, english: boolean) => string;
};

export function ModelComparisonReport({ cases, models, entries, revision, busy, english, caseLabel, rubricLabel }: Props) {
  const t = (en: string, uk: string) => english ? en : uk;
  const [report, setReport] = useState<{ revision: number; text: string } | null>(null);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "unavailable">("idle");
  const reportField = useRef<HTMLTextAreaElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const pendingFocus = useRef(false);
  const copyVersion = useRef(0);
  const visible = entries.filter(entry => entry.revision === revision);
  const text = report?.revision === revision ? report.text : null;

  useEffect(() => {
    if (text !== null && pendingFocus.current) {
      pendingFocus.current = false;
      reportField.current?.focus();
    }
  }, [text]);

  function prepareReport() {
    const lines = [
      t("Synthetic model review — observations", "Синтетичне рев’ю моделей — спостереження"),
      t("Model labels are anonymized in configured order. Results are individual samples, not a ranking, prediction, or evidence of learner knowledge.", "Назви моделей замінено порядковими позначеннями. Результати — окремі спостереження, а не рейтинг, прогноз чи доказ знань учня."),
      t("Measured server time includes handling, provider wait, and any same-model retry.", "Виміряний серверний час включає обробку, очікування провайдера й можливий повтор тієї самої моделі."),
    ];
    cases.forEach((item, caseIndex) => {
      const known = item.case_id === "delivery-boundary-v1" || item.case_id === "shared-default-list-v1";
      lines.push("", t("Case", "Зразок") + " " + (caseIndex + 1) + (known ? ": " + caseLabel(item.case_id, english) : ""));
      models.forEach((model, modelIndex) => {
        const alias = t("Model", "Модель") + " " + (modelIndex + 1);
        const entry = visible.find(value => value.caseId === item.case_id && value.model === model);
        if (!entry) {
          lines.push(alias + ": " + t("Not run", "Не запускалася"));
          return;
        }
        if (entry.failed) {
          lines.push(alias + ": " + t("Result unconfirmed — ", "Результат не підтверджено — ") + modelFailureMessage(entry.failed, english));
          return;
        }
        if (!entry.result) {
          lines.push(alias + ": " + t("Result unavailable", "Результат недоступний"));
          return;
        }
        const checks = entry.result.checks;
        const observations = item.rubric.map(criterion => {
          const found = checks.find(check => check.id === criterion.id);
          return { criterion, met: typeof found?.met === "boolean" ? found.met : null };
        });
        const checked = observations.filter(check => check.met !== null).length;
        const met = observations.filter(check => check.met === true).length;
        lines.push(alias + ": " + (checked > 0 ? t("Returned check observations", "Отримані перевірки") + " " + met + "/" + checked : t("No check observations available", "Немає доступних результатів перевірок")));
        observations.forEach(({ criterion, met: result }) => {
          const status = result === null ? t("Unavailable", "Недоступно") : result ? t("Met", "Є") : t("Missed", "Немає");
          lines.push("  - " + status + ": " + rubricLabel(item.case_id, criterion, english));
        });
        const elapsed = entry.result.server_elapsed_ms;
        const time = typeof elapsed === "number" && Number.isSafeInteger(elapsed) && elapsed >= 0
          ? (elapsed === 0 ? "<1" : String(elapsed)) + " " + t("ms", "мс")
          : t("Unavailable", "Недоступно");
        lines.push("  " + t("Measured server time: ", "Виміряний серверний час: ") + time);
      });
    });
    pendingFocus.current = true;
    copyVersion.current += 1;
    setReport({ revision, text: lines.join("\n") });
    setCopyStatus("idle");
    if (text !== null) { pendingFocus.current = false; reportField.current?.focus(); }
  }

  async function copy() {
    if (text === null) return;
    const version = ++copyVersion.current;
    try {
      await navigator.clipboard.writeText(text);
      if (version === copyVersion.current) setCopyStatus("copied");
    } catch {
      if (version !== copyVersion.current || !reportField.current) return;
      if (document.activeElement === copyButton.current || document.activeElement === document.body) {
        reportField.current.focus();
        reportField.current.select();
      }
      setCopyStatus("unavailable");
    }
  }

  return <div className="min-w-0 space-y-3 rounded-lg border border-stone-200 p-3">
    <h5 className="font-semibold text-sm">{t("Comparison report", "Звіт порівняння")}</h5>
    <p className="text-xs text-stone-600">{t("Prepare an editable snapshot from this configuration. Model 1 is the primary model; later numbers follow the configured order. Model IDs, keys, URLs, provider text and learner data are excluded by default.", "Підготуй редагований знімок поточної конфігурації. Модель 1 — основна; наступні номери відповідають налаштованому порядку. ID моделей, ключі, адреси, відповіді провайдера й дані учня не включаються за замовчуванням.")}</p>
    <Button type="button" variant="secondary" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={busy || visible.length === 0} onClick={prepareReport}>
      {t("Prepare report", "Підготувати звіт")}
    </Button>
    {text !== null && <>
      <label className="block text-sm font-medium">{t("Editable report snapshot", "Редагований знімок звіту")}
        <textarea ref={reportField} className="mt-1 block w-full min-w-0 max-w-full resize-y rounded-md border border-stone-300 p-2 font-mono text-xs focus-visible:ring-2 focus-visible:ring-indigo-500" rows={10} value={text}
          onChange={event => { copyVersion.current += 1; setReport({ revision, text: event.target.value }); setCopyStatus("idle"); }} />
      </label>
      <p className="text-xs text-stone-500">{t("Review before copying. Prepare a new report to include later test results.", "Перевір перед копіюванням. Для нових результатів підготуй звіт ще раз.")}</p>
      <Button type="button" size="sm" ref={copyButton} className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={copy}>{t("Copy report", "Скопіювати звіт")}</Button>
      <p className="text-xs text-stone-600" role="status" aria-atomic="true">{copyStatus === "copied" ? t("Copied.", "Скопійовано.") : copyStatus === "unavailable" ? t("Clipboard unavailable; select the text and copy it manually.", "Буфер обміну недоступний; виділи й скопіюй текст вручну.") : ""}</p>
    </>}
  </div>;
}
