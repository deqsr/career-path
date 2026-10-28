"use client";

import * as React from "react";
import { api } from "@/lib/api";
import { CodeEditor } from "@/components/ui/CodeEditor";

type RunResult = { execution_status: string; stdout: string; stderr: string; elapsed_ms: number };

const runStatusLabels: Record<string, string> = {
  executed: "Код виконано",
  runner_unavailable: "Середовище виконання тимчасово недоступне. Спробуйте ще раз.",
  code_timeout: "Код перевищив ліміт часу виконання.",
  syntax_error: "У коді є синтаксична помилка.",
  runtime_error: "Під час виконання коду сталася помилка.",
};

export function PracticePanel({ sessionId, stepId, code, onCodeChange, disabled }: {
  sessionId: string; stepId: string; code: string;
  onCodeChange: (code: string) => void; disabled: boolean;
}) {
  const [stdin, setStdin] = React.useState("");
  const [result, setResult] = React.useState<RunResult | null>(null);
  const [running, setRunning] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  const run = async () => {
    if (!code.trim() || disabled || running) return;
    setRunning(true); setError(null); setResult(null);
    try { setResult(await api.runRetentionCode(sessionId, stepId, code, stdin)); }
    catch (failure) { setError(failure instanceof Error ? failure.message : "Не вдалося запустити код."); }
    finally { setRunning(false); }
  };

  return <div className="space-y-3">
    <label className="block font-semibold text-stone-800">Ваш код</label>
    <CodeEditor key={stepId} value={code} onChange={onCodeChange} readOnly={disabled || running}
      className="min-h-64 rounded-xl border border-stone-300" />
    <label htmlFor={`stdin-${stepId}`} className="block text-sm text-stone-700">Вхідні дані для пробного запуску</label>
    <textarea id={`stdin-${stepId}`} value={stdin} onChange={(event) => setStdin(event.target.value)}
      maxLength={4000} rows={2} disabled={disabled || running}
      className="w-full rounded-lg border border-stone-300 p-2 font-mono text-sm" />
    <button type="button" onClick={run} disabled={disabled || running || !code.trim()}
      className="rounded-lg border border-indigo-300 px-4 py-2 text-sm font-semibold text-indigo-800 disabled:opacity-50">
      {running ? "Виконуємо…" : "Пробний запуск"}
    </button>
    <p className="text-xs text-stone-500">Пробний запуск не перевіряє умову й не змінює прогрес. Для перевірки надішліть відповідь.</p>
    {error && <p role="alert" className="text-sm text-rose-700">{error}</p>}
    {result && <div className="rounded-lg bg-stone-950 p-4 font-mono text-xs text-stone-100" role="status">
      <p className="mb-2 text-stone-300">{runStatusLabels[result.execution_status] ?? "Не вдалося виконати код."}</p>
      {result.execution_status !== "runner_unavailable" && <pre className="whitespace-pre-wrap break-all">{result.stdout || "(порожній вивід)"}</pre>}
      {result.stderr && <pre className="mt-2 whitespace-pre-wrap break-all text-amber-300">{result.stderr}</pre>}
    </div>}
  </div>;
}
