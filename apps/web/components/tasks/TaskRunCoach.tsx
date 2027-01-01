"use client";

import * as React from "react";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

export type TaskRunSnapshot = {
  status: string;
  exit_code?: number | null;
  stdout: string;
  stderr: string;
  executedCode: string;
};

const pythonAdvice: Record<string, string> = {
  SyntaxError: "Перевірте дужки, лапки й двокрапку в кінці конструкції. Причина іноді у попередньому рядку.",
  IndentationError: "Звірте відступ із сусідніми рядками того самого блоку. Після if, for чи def потрібен вкладений блок.",
  TabError: "Замініть суміш табуляцій та пробілів одним видом відступу в усьому блоці.",
  NameError: "Знайдіть перше присвоєння цій змінній. Перевірте написання, область видимості й те, чи виконався цей рядок.",
  TypeError: "Виведіть type(...) для значень у проблемній операції та порівняйте з типами, яких вона очікує.",
  AttributeError: "Перед зверненням до атрибута перевірте type(...) та чи не стало значення None.",
  ValueError: "Виведіть repr(...) для вхідного значення. Чи справді його формат підходить для перетворення?",
  KeyError: "Перевірте потрібний ключ і наявні ключі словника. Вирішіть, якою має бути поведінка, коли ключ відсутній.",
  IndexError: "Порівняйте індекс із довжиною послідовності. Перевірте приклади з порожнім списком та одним елементом.",
  ZeroDivisionError: "Перевірте знаменник саме перед діленням. Якого результату вимагає умова для нуля?",
  AssertionError: "Відтворіть одну перевірку: запишіть вхід, очікуване значення й фактичний результат.",
  RecursionError: "Пройдіть один маленький приклад вручну: чи кожен виклик наближає аргумент до базового випадку?",
  EOFError: "Цей редактор запускає код без інтерактивного вводу. Для пробного запуску задайте невеликий приклад прямо в коді.",
};

const englishAdvice: Record<string, string> = {
  "SyntaxError": "Check parentheses, quotes and trailing colons, including the previous line.",
  "IndentationError": "Compare indentation with adjacent lines in the same block. if, for and def need a nested block.",
  "TabError": "Use a single indentation style consistently instead of mixing tabs and spaces.",
  "NameError": "Find the first assignment. Check spelling, scope and whether it ran.",
  "TypeError": "Inspect type(...) for each value and compare with the expected operand types.",
  "AttributeError": "Check type(...) and whether the value is None before accessing the attribute.",
  "ValueError": "Inspect repr(...) of the input. Does its format support the conversion?",
  "KeyError": "Check the requested key and available dictionary keys. Decide how to handle missing keys.",
  "IndexError": "Compare index and sequence length. Try empty and single-item lists.",
  "ZeroDivisionError": "Inspect the denominator immediately before division. What does the requirement say about zero?",
  "AssertionError": "Reproduce a single check: record input, expected value and actual result.",
  "RecursionError": "Trace a tiny example manually: does each call move toward the base case?",
  "EOFError": "This editor runs without interactive input. For a test, define a small sample input directly in code."
};

export function describeRun(run: TaskRunSnapshot, english = false): { label: string; advice: string; line?: number } {
  const tr = (uk: string, en: string) => english ? en : uk;
  if (run.status === "runner_unavailable") {
    return { label: tr("Середовище не повернуло результат", "Runner returned no result"), advice: tr("Не змінюйте код лише через цей статус. Повторіть запуск пізніше: причину помилки у вашому коді не встановлено.", "Do not change your code based on this status alone. Retry later; no code error was diagnosed.") };
  }
  if (run.status === "timeout") {
    return { label: tr("Час вичерпано", "Timed out"), advice: tr("Спробуйте найменший вхідний приклад. У циклі перевірте, чи змінюється умова виходу на кожному кроці.", "Try the smallest input. Check whether a loop's exit condition changes each iteration.") };
  }

  const error = [...run.stderr.matchAll(/^([A-Za-z_][\w.]*Error)\b/gm)].at(-1)?.[1]
    ?? (/Синтаксична помилка:/u.test(run.stderr) ? "SyntaxError" : undefined);
  // Only point into the learner's script, never a Python library frame.
  const frame = [...run.stderr.matchAll(/^\s*File "(?:[^"\n]*[/\\]main\.py|main\.py|<string>)", line (\d+)/gm)].at(-1);
  const line = Number(frame?.[1] ?? /\(рядок (\d+)\)/u.exec(run.stderr)?.[1]);
  return {
    label: error ?? tr("Помилка виконання", "Execution error"),
    advice: (error && (english ? englishAdvice : pythonAdvice)[error]) || tr("Знайдіть останній рядок повідомлення про помилку. На найменшому прикладі перевірте значення перед операцією, яка не виконалася.", "Find the last error line and inspect values immediately before the failed operation using a tiny input."),
    line: Number.isInteger(line) && line >= 1 && line <= run.executedCode.split("\n").length ? line : undefined,
  };
}

export function TaskRunCoach({ run, editedSinceRun, taskTitle, criteria }: {
  run: TaskRunSnapshot; editedSinceRun: boolean; taskTitle: string; criteria: string[];
}) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const diagnosis = describeRun(run, locale === "en");
  const [draft, setDraft] = React.useState<string | null>(null);
  const [addedCode, setAddedCode] = React.useState(false);
  const [addedOutput, setAddedOutput] = React.useState(false);
  const [copyStatus, setCopyStatus] = React.useState("");
  const editor = React.useRef<HTMLTextAreaElement>(null);
  const prepareButton = React.useRef<HTMLButtonElement>(null);
  const copyVersion = React.useRef(0);
  const pendingFocus = React.useRef<"editor" | "prepare" | null>(null);
  React.useEffect(() => {
    if (pendingFocus.current === "editor" && draft !== null) { pendingFocus.current = null; editor.current?.focus(); }
    else if (pendingFocus.current === "prepare" && draft === null) { pendingFocus.current = null; prepareButton.current?.focus(); }
  }, [draft]);
  const updateDraft = (value: string) => { copyVersion.current += 1; setDraft(value); setCopyStatus(""); };
  const location = diagnosis.line ? tr(` · рядок ${diagnosis.line}`, ` · line ${diagnosis.line}`) : "";

  function prepareDraft() {
    pendingFocus.current = "editor";
    updateDraft([
      tr(`Завдання: ${taskTitle}`, `Task: ${taskTitle}`),
      criteria.length ? tr(`Критерії:\n${criteria.map(c => `- ${c}`).join("\n")}`, `Criteria:\n${criteria.map(c => `- ${c}`).join("\n")}`) : "",
      tr(`Результат запуску: ${diagnosis.label}${location}`, `Run result: ${diagnosis.label}${location}`),
      tr("Що я очікую побачити: …", "What I expect to see: …"),
      tr("Що я вже перевірив(-ла): …", "What I have checked: …"),
      tr("Підкажи один наступний крок для перевірки моєї гіпотези, без готового розв’язку.", "Suggest one next step to verify my hypothesis, without giving a full solution."),
    ].filter(Boolean).join("\n\n"));
    setAddedCode(false);
    setAddedOutput(false);
  }

  async function copyDraft() {
    if (!draft?.trim()) return;
    const version = ++copyVersion.current;
    const trigger = document.activeElement;
    try {
      await navigator.clipboard.writeText(draft);
      if (version !== copyVersion.current || editor.current?.value !== draft) return;
      setCopyStatus(tr("Скопійовано. Вставте запит туди, де хочете отримати допомогу.", "Copied. Paste the brief where you want help."));
    } catch {
      if (version !== copyVersion.current || editor.current?.value !== draft) return;
      if (document.activeElement === trigger || document.activeElement === document.body) { editor.current?.focus(); editor.current?.select(); }
      setCopyStatus(tr("Буфер недоступний. Виділіть і скопіюйте запит вручну.", "Clipboard unavailable. Select and copy the brief manually."));
    }
  }

  return (
    <section aria-label={tr("Наступний крок після запуску", "Next step after running code")} className="min-w-0 [overflow-wrap:anywhere] rounded-2xl border border-amber-200 bg-amber-50/60 p-3 sm:p-4 space-y-3 text-sm text-stone-800">
      <div>
        <p className="text-xs font-semibold text-amber-800">{tr("Розбір запуску · без ШІ", "Run diagnosis · not AI")}</p>
        <h3 className="mt-1 font-semibold">{diagnosis.label}{location}</h3>
        {diagnosis.line && (
          <pre tabIndex={0} aria-label={tr("Рядок коду запуску", "Executed code line")} className="mt-2 max-w-full overflow-x-auto focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-lg bg-white px-3 py-2 text-xs">
            {run.executedCode.split("\n")[diagnosis.line - 1]}
          </pre>
        )}
        <p className="mt-2">{diagnosis.advice}</p>
        {editedSinceRun && <p className="mt-2 text-xs font-medium">{tr("Код у редакторі вже змінено. Це розбір попереднього запуску.", "Editor code has changed. This diagnosis concerns the previous run.")}</p>}
      </div>
      {draft === null ? (
        <Button type="button" size="sm" variant="secondary" ref={prepareButton} className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={prepareDraft}>{tr("Підготувати запит для ментора або ШІ", "Prepare mentor or AI brief")}</Button>
      ) : (
        <div className="space-y-2 border-t border-amber-200 pt-3">
          <label className="block font-medium" htmlFor="task-run-handoff">{tr("Ваш запит", "Your brief")}</label>
          <p className="text-xs">{tr("Код і вивід не включені автоматично. Перегляньте текст і приберіть секрети перед копіюванням. Нічого не надсилається.", "Code and output are not included automatically. Review the text and remove secrets before copying. Nothing is sent.")}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={addedCode} onClick={() => {
              updateDraft(`${draft}\n\n${tr("Код під час запуску:", "Code at run time:")}\n${run.executedCode}`);
              setAddedCode(true);
            }}>{tr("+ Код із запуску", "+ Code from run")}</Button>
            <Button type="button" variant="secondary" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={addedOutput || !(run.stdout || run.stderr)} onClick={() => {
              updateDraft([draft, run.stdout && `stdout:\n${run.stdout}`, run.stderr && `stderr:\n${run.stderr}`].filter(Boolean).join("\n\n"));
              setAddedOutput(true);
            }}>{tr("+ Вивід термінала", "+ Terminal output")}</Button>
          </div>
          <textarea id="task-run-handoff" ref={editor} rows={7} value={draft} onChange={e => updateDraft(e.target.value)}
            className="w-full min-w-0 max-w-full resize-y rounded-lg border border-stone-300 bg-white p-3 text-sm focus-visible:ring-2 focus-visible:ring-indigo-500" />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal py-2" disabled={!draft.trim()} onClick={copyDraft}>{tr("Скопіювати запит", "Copy brief")}</Button>
            <Button type="button" variant="ghost" size="sm" className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={() => { copyVersion.current += 1; setCopyStatus(""); pendingFocus.current = "prepare"; setDraft(null); }}>{tr("Закрити", "Close")}</Button>
            <span role="status" aria-atomic="true" className="text-xs">{copyStatus}</span>
          </div>
        </div>
      )}
    </section>
  );
}
