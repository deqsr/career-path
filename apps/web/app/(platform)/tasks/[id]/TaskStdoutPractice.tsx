"use client";

import * as React from "react";
import { Button } from "@/components/ui/Button";
import { isRunnerInputReceipt, verifyRunnerInput, type InputIdentity } from "./runnerInputReceiptUtils";
import { compareReturnedStdout, MAX_EXPECTED_STDOUT, type PracticeRun, type StdoutExpectation } from "./stdoutPracticeUtils";

export function TaskStdoutPractice({ code, locale, recorded, captured, output, running, sessionCurrent, onRecord, onClear }: {
  code: string;
  locale: "uk" | "en";
  recorded: StdoutExpectation | null;
  captured: StdoutExpectation | null;
  output: PracticeRun | null;
  running: boolean;
  sessionCurrent: () => boolean;
  onRecord: (code: string, stdout: string) => boolean;
  onClear: () => void;
}) {
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const [draft, setDraft] = React.useState("");
  const [tooLarge, setTooLarge] = React.useState(false);
  const [recordFailed, setRecordFailed] = React.useState(false);
  const [checked, setChecked] = React.useState<{ output: PracticeRun; captured: StdoutExpectation; identity: InputIdentity } | null>(null);
  React.useEffect(() => {
    if (!captured || !output || captured.code !== output.executedCode ||
        !isRunnerInputReceipt(output) || !output.runner_response_received || !sessionCurrent()) return;
    let active = true;
    // Recheck the submitted snapshot, not whatever is currently in the editor.
    void verifyRunnerInput(output, captured.code, "").then(identity => {
      if (active && sessionCurrent()) setChecked({ output, captured, identity });
    });
    return () => { active = false; };
  }, [captured, output, sessionCurrent]);

  const ready = recorded !== null && recorded.code === code && recorded.stdout === draft && !tooLarge;
  const exactReceipt = Boolean(captured && output && captured.code === output.executedCode &&
    isRunnerInputReceipt(output) && output.runner_response_received);
  const identity = checked && checked.output === output && checked.captured === captured ? checked.identity : null;
  const comparison = captured && output
    ? exactReceipt && identity === null ? null : compareReturnedStdout(captured, output, identity ?? "unavailable")
    : null;
  const displayExactOutput = comparison === "match" || comparison === "different";

  if (!sessionCurrent()) return null;
  return (
    <section aria-label={t("Predict and check stdout", "Спрогнозуйте й перевірте stdout")} className="min-w-0 space-y-3 border-t border-border bg-surface-raised px-4 py-4 text-sm text-text-primary">
      <div>
        <h3 className="font-semibold">{t("Predict before you run", "Спрогнозуйте перед запуском")}</h3>
        <p className="mt-1 text-[13px] leading-relaxed text-text-secondary">
          {t("Write the stdout you expect, including spaces and line breaks (empty means no stdout). Record it for one explicit Run code action, then compare with what the runner actually returned. The prediction stays in this tab; ordinary Run behavior is unchanged.",
            "Запишіть очікуваний stdout із пробілами й переносами (порожній текст означає відсутність stdout). Зафіксуйте його для одного ручного запуску й порівняйте з повернутим результатом. Прогноз залишається у цій вкладці; звичайний запуск працює як і раніше.")}
        </p>
      </div>
      <label className="block space-y-1">
        <span className="text-[13px] font-medium">{t("Expected stdout", "Очікуваний stdout")}</span>
        <textarea value={draft} rows={3} spellCheck={false}
          onChange={event => {
            if (!sessionCurrent()) return;
            const value = event.target.value;
            setRecordFailed(false); onClear();
            if (value.length > MAX_EXPECTED_STDOUT) { setTooLarge(true); return; }
            setTooLarge(false); setDraft(value);
          }} className="w-full min-w-0 rounded-md border border-control-border bg-surface p-3 font-mono text-sm text-text-primary resize-y" />
      </label>
      {tooLarge && <p role="alert" className="text-[13px] text-amber-900">
        {t("Prediction exceeds 8,000 characters; the paste was rejected in full. Enter a shorter expectation.", "Прогноз довший за 8 000 символів; вставлення відхилено повністю. Введіть коротший прогноз.")}
      </p>}
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" variant="secondary" size="sm" className="h-auto min-h-11 whitespace-normal py-2"
          disabled={running || tooLarge || ready} onClick={() => {
            if (sessionCurrent()) setRecordFailed(!onRecord(code, draft));
          }}>
          {t("Record for next run", "Зафіксувати для наступного запуску")}
        </Button>
        {recorded && <Button type="button" variant="ghost" size="sm" className="text-primary hover:bg-surface-alt min-h-11"
          onClick={() => { if (sessionCurrent()) onClear(); }}>{t("Clear prediction", "Очистити прогноз")}</Button>}
      </div>
      <p role="status" className={`text-xs ${ready ? "text-emerald-900" : "text-amber-900"}`}>
        {recordFailed ? t("The editor or run state changed. Record the expectation again.", "Редактор або стан запуску змінився. Зафіксуйте прогноз знову.")
          : ready ? t("Recorded for the next explicit run of this exact code.", "Зафіксовано для наступного ручного запуску саме цього коду.")
            : recorded ? t("Code changed after recording. Record a new expectation for this revision.", "Код змінився після фіксації. Запишіть новий прогноз для цієї версії.")
              : ""}
      </p>
      {captured && (output || running) && (
        <div className="space-y-3 rounded-md border border-border bg-surface p-3">
          <div>
            <h4 className="font-semibold">{t("Your local stdout self-check", "Ваша локальна самоперевірка stdout")}</h4>
            {code !== captured.code && <p role="status" className="mt-1 text-[13px] font-medium text-amber-900">
              {t("The editor has changed. This expectation belongs to the earlier submitted code, not the current editor.", "Редактор змінився. Цей прогноз належить попередньому надісланому коду, а не поточному редактору.")}
            </p>}
          </div>
          <p role="status" className={`text-sm font-semibold ${comparison === "match" ? "text-emerald-900" : "text-text-primary"}`}>
            {!output ? t("Expectation captured before this run; waiting for the runner.", "Прогноз зафіксовано до цього запуску; очікуємо відповідь.")
              : comparison === null ? t("Checking exact submitted input…", "Перевіряємо точний надісланий ввід…")
                : comparison === "match" ? t("Returned stdout matches your prediction.", "Повернутий stdout збігається з вашим прогнозом.")
                  : comparison === "different" ? t("Returned stdout differs from your prediction.", "Повернутий stdout відрізняється від вашого прогнозу.")
                    : comparison === "unfinished" ? t("No comparison: the runner did not report a successful exit. Inspect the terminal.", "Немає порівняння: runner не повідомив про успішне завершення. Перегляньте термінал.")
                      : t("No comparison: exact input or accepted runner response could not be confirmed.", "Немає порівняння: не підтверджено точний ввід або прийняту відповідь runner.")}
          </p>
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="min-w-0">
              <p className="text-[13px] font-medium text-text-secondary">{t("Recorded expectation", "Зафіксований прогноз")}</p>
              <pre aria-label={t("Recorded expectation text", "Текст зафіксованого прогнозу")} className="mt-1 max-h-44 overflow-auto rounded-md border border-border-strong p-2 text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">{JSON.stringify(captured.stdout)}</pre>
            </div>
            {displayExactOutput && output && <div className="min-w-0">
              <p className="text-[13px] font-medium text-text-secondary">{t("Returned stdout", "Повернутий stdout")}</p>
              <pre aria-label={t("Returned stdout text", "Текст повернутого stdout")} className="mt-1 max-h-44 overflow-auto rounded-md border border-border-strong p-2 text-xs whitespace-pre-wrap [overflow-wrap:anywhere]">{JSON.stringify(output.stdout)}</pre>
            </div>}
          </div>
          <p className="text-[13px] text-text-muted">
            {t("Escaped text shows line breaks as \\n. This checks only the returned text, which can be truncated; it is not a test result, grade, progress receipt or proof of mastery.", "Екранований текст показує переноси як \\n. Це перевірка лише повернутого тексту, який може бути обрізано; не результат тесту, оцінка, квитанція прогресу чи доказ майстерності.")}
          </p>
        </div>
      )}
    </section>
  );
}
