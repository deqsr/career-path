"use client";

import * as React from "react";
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

export function describeRun(run: TaskRunSnapshot): { label: string; advice: string; line?: number } {
  if (run.status === "runner_unavailable") {
    return { label: "Середовище не повернуло результат", advice: "Не змінюйте код лише через цей статус. Повторіть запуск пізніше: причину помилки у вашому коді не встановлено." };
  }
  if (run.status === "timeout") {
    return { label: "Час вичерпано", advice: "Спробуйте найменший вхідний приклад. У циклі перевірте, чи змінюється умова виходу на кожному кроці." };
  }

  const error = [...run.stderr.matchAll(/^([A-Za-z_][\w.]*Error)\b/gm)].at(-1)?.[1]
    ?? (/Синтаксична помилка:/u.test(run.stderr) ? "SyntaxError" : undefined);
  // Only point into the learner's script, never a Python library frame.
  const frame = [...run.stderr.matchAll(/^\s*File "(?:[^"\n]*[/\\]main\.py|main\.py|<string>)", line (\d+)/gm)].at(-1);
  const line = Number(frame?.[1] ?? /\(рядок (\d+)\)/u.exec(run.stderr)?.[1]);
  return {
    label: error ?? "Помилка виконання",
    advice: (error && pythonAdvice[error]) || "Знайдіть останній рядок повідомлення про помилку. На найменшому прикладі перевірте значення перед операцією, яка не виконалася.",
    line: Number.isInteger(line) && line >= 1 && line <= run.executedCode.split("\n").length ? line : undefined,
  };
}

export function TaskRunCoach({ run, editedSinceRun, taskTitle, criteria }: {
  run: TaskRunSnapshot; editedSinceRun: boolean; taskTitle: string; criteria: string[];
}) {
  const diagnosis = describeRun(run);
  const [draft, setDraft] = React.useState<string | null>(null);
  const [addedCode, setAddedCode] = React.useState(false);
  const [addedOutput, setAddedOutput] = React.useState(false);
  const [copyStatus, setCopyStatus] = React.useState("");
  const editor = React.useRef<HTMLTextAreaElement>(null);
  const updateDraft = (value: string) => { setDraft(value); setCopyStatus(""); };
  const location = diagnosis.line ? ` · рядок ${diagnosis.line}` : "";

  function prepareDraft() {
    updateDraft([
      `Завдання: ${taskTitle}`,
      criteria.length ? `Критерії:\n${criteria.map(c => `- ${c}`).join("\n")}` : "",
      `Результат запуску: ${diagnosis.label}${location}`,
      "Що я очікую побачити: …",
      "Що я вже перевірив(-ла): …",
      "Підкажи один наступний крок для перевірки моєї гіпотези, без готового розв’язку.",
    ].filter(Boolean).join("\n\n"));
    setAddedCode(false);
    setAddedOutput(false);
  }

  async function copyDraft() {
    if (!draft?.trim()) return;
    try {
      await navigator.clipboard.writeText(draft);
      setCopyStatus("Скопійовано. Вставте запит туди, де хочете отримати допомогу.");
    } catch {
      editor.current?.focus();
      editor.current?.select();
      setCopyStatus("Текст виділено. Скопіюйте його вручну.");
    }
  }

  return (
    <section aria-label="Наступний крок після запуску" className="rounded-2xl border border-amber-200 bg-amber-50/60 p-4 space-y-3 text-sm text-stone-800">
      <div>
        <p className="text-xs font-semibold text-amber-800">Розбір запуску · без ШІ</p>
        <h3 className="mt-1 font-semibold">{diagnosis.label}{location}</h3>
        {diagnosis.line && (
          <pre className="mt-2 overflow-x-auto rounded-lg bg-white px-3 py-2 text-xs">
            {run.executedCode.split("\n")[diagnosis.line - 1]}
          </pre>
        )}
        <p className="mt-2">{diagnosis.advice}</p>
        {editedSinceRun && <p className="mt-2 text-xs font-medium">Код у редакторі вже змінено. Це розбір попереднього запуску.</p>}
      </div>
      {draft === null ? (
        <Button type="button" size="sm" variant="secondary" onClick={prepareDraft}>Підготувати запит для ментора або ШІ</Button>
      ) : (
        <div className="space-y-2 border-t border-amber-200 pt-3">
          <label className="block font-medium" htmlFor="task-run-handoff">Ваш запит</label>
          <p className="text-xs">Код і вивід не включені автоматично. Перегляньте текст і приберіть секрети перед копіюванням. Нічого не надсилається.</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="secondary" size="sm" disabled={addedCode} onClick={() => {
              updateDraft(`${draft}\n\nКод під час запуску:\n${run.executedCode}`);
              setAddedCode(true);
            }}>+ Код із запуску</Button>
            <Button type="button" variant="secondary" size="sm" disabled={addedOutput || !(run.stdout || run.stderr)} onClick={() => {
              updateDraft([draft, run.stdout && `stdout:\n${run.stdout}`, run.stderr && `stderr:\n${run.stderr}`].filter(Boolean).join("\n\n"));
              setAddedOutput(true);
            }}>+ Вивід термінала</Button>
          </div>
          <textarea id="task-run-handoff" ref={editor} rows={7} value={draft} onChange={e => updateDraft(e.target.value)}
            className="w-full rounded-lg border border-stone-300 bg-white p-3 text-sm" />
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" disabled={!draft.trim()} onClick={copyDraft}>Скопіювати запит</Button>
            <Button type="button" variant="ghost" size="sm" onClick={() => setDraft(null)}>Закрити</Button>
            <span role="status" className="text-xs">{copyStatus}</span>
          </div>
        </div>
      )}
    </section>
  );
}
