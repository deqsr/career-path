"use client";

import { isBrowserOffline } from "./connection";
import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { api } from "@/lib/api";
import { CodeEditor } from "@/components/ui/CodeEditor";

type RunResult = { execution_status: string; stdout: string; stderr: string; elapsed_ms: number };



export function PracticePanel({ sessionId, stepId, code, onCodeChange, disabled, offline = false }: {
  sessionId: string; stepId: string; code: string;
  onCodeChange: (code: string) => void; disabled: boolean; offline?: boolean;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const runStatusLabels: Record<string, string> = {
    executed: t("Код виконано", "Code executed"),
    runner_unavailable: t("Середовище виконання тимчасово недоступне. Спробуйте ще раз.", "Runner temporarily unavailable. Try again."),
    code_timeout: t("Код перевищив ліміт часу виконання.", "Code exceeded the execution time limit."),
    syntax_error: t("У коді є синтаксична помилка.", "The code has a syntax error."),
    runtime_error: t("Під час виконання коду сталася помилка.", "A runtime error occurred."),
  };
  const [stdin, setStdin] = React.useState("");
  const [result, setResult] = React.useState<RunResult | null>(null);
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const editorHost = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const host = editorHost.current;
    if (!host) return;
    const label = () => {
      const editor = host.querySelector<HTMLElement>(".cm-content");
      editor?.setAttribute("aria-label", locale === "en" ? "Your Python code" : "Ваш Python-код");
      editor?.setAttribute("aria-describedby", `review-editor-help-${stepId}`);
      return Boolean(editor);
    };
    if (label()) return;
    const observer = new MutationObserver(() => { if (label()) observer.disconnect(); });
    observer.observe(host, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [stepId, locale]);

  const run = async () => {
    if (!code.trim() || disabled || running || isBrowserOffline()) return;
    setRunning(true); setError(null); setResult(null);
    try { setResult(await api.runRetentionCode(sessionId, stepId, code, stdin)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : t("Не вдалося запустити код.", "Could not run code.")); }
    finally { setRunning(false); }
  };

  return <div className="min-w-0 space-y-3">
    <p className="block font-semibold text-stone-800">{t("Ваш код", "Your code")}</p>
    <p id={`review-editor-help-${stepId}`} className="text-xs text-stone-600">{t("Tab додає відступ. Щоб вийти з редактора клавіатурою, натисніть Escape, потім Tab.", "Tab indents. To leave the editor by keyboard, press Escape, then Tab.")}</p>
    <div ref={editorHost} className="min-w-0"><CodeEditor key={stepId} value={code} onChange={onCodeChange} readOnly={disabled || running}
      className="h-[min(45vh,320px)] min-h-[220px] max-w-full rounded-xl border border-stone-300 [&_.cm-editor]:h-full [&_.cm-scroller]:overflow-auto [&_.cm-focused]:ring-2 [&_.cm-focused]:ring-inset [&_.cm-focused]:ring-indigo-500" /></div>
    <label htmlFor={`stdin-${stepId}`} className="block text-sm text-stone-700">{t("Вхідні дані для пробного запуску", "Input for trial run")}</label>
    <textarea id={`stdin-${stepId}`} value={stdin} onChange={(event) => setStdin(event.target.value)}
      maxLength={4000} rows={2} disabled={disabled || running}
      className="w-full min-w-0 max-w-full resize-y rounded-lg border border-stone-300 p-2 font-mono text-sm focus-visible:ring-2 focus-visible:ring-indigo-500" />
    <button type="button" onClick={run} disabled={disabled || offline || running || !code.trim()}
      className="min-h-11 max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg border border-indigo-300 px-4 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-50">
      {running ? t("Виконуємо…", "Running…") : t("Пробний запуск", "Trial run")}
    </button>
    <p className="text-xs text-stone-500">{t("Пробний запуск не перевіряє умову й не змінює прогрес. Для перевірки надішліть відповідь.", "A trial run does not verify the requirement or change progress. Submit the answer for verification.")}</p>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    <p role="status" aria-atomic="true" className="sr-only">{running ? t("Виконуємо…", "Running…") : result ? runStatusLabels[result.execution_status] ?? t("Не вдалося виконати код.", "Could not execute code.") : ""}</p>
    {result && <div tabIndex={0} role="region" aria-label={t("Вивід пробного запуску", "Trial run output")} className="min-w-0 max-w-full max-h-56 overflow-auto rounded-lg bg-stone-950 p-4 font-mono text-xs text-stone-100 focus-visible:ring-2 focus-visible:ring-indigo-500">
      <p className="mb-2 text-stone-300">{runStatusLabels[result.execution_status] ?? t("Не вдалося виконати код.", "Could not execute code.")}</p>
      {result.execution_status !== "runner_unavailable" && <pre className="whitespace-pre-wrap break-all">{result.stdout || t("(порожній вивід)", "(empty output)")}</pre>}
      {result.stderr && <pre className="mt-2 whitespace-pre-wrap break-all text-amber-300">{result.stderr}</pre>}
    </div>}
  </div>;
}
