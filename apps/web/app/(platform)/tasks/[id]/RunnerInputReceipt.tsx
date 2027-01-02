"use client";

import { useEffect, useMemo, useState } from "react";
import { isRunnerInputReceipt, verifyRunnerInput, type InputIdentity } from "./runnerInputReceiptUtils";

export function RunnerInputReceiptCard({ receipt, code, stdin = "", locale }: {
  receipt: unknown; code: string; stdin?: string; locale: "uk" | "en";
}) {
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  // Only an opaque render identity and a status survive an async verification.
  // New code, stdin or receipt can never render a previous matching status.
  const revision = useMemo(() => ({
    hasReceipt: isRunnerInputReceipt(receipt), codeLength: code.length, stdinLength: stdin.length,
  }), [receipt, code, stdin]);
  const [checked, setChecked] = useState<{ revision: object; identity: InputIdentity } | null>(null);
  useEffect(() => {
    let active = true;
    if (isRunnerInputReceipt(receipt)) {
      void verifyRunnerInput(receipt, code, stdin).then(identity => {
        if (active) setChecked({ revision, identity });
      });
    }
    return () => { active = false; };
  }, [receipt, code, stdin, revision]);

  if (!isRunnerInputReceipt(receipt)) return null;
  const identity = checked?.revision === revision ? checked.identity : null;
  return <section className="min-w-0 space-y-2 rounded-lg border border-stone-300 bg-white p-3 text-sm text-stone-900 [overflow-wrap:anywhere]">
    <h3 className="font-semibold">{t("Exact runner input receipt", "Квитанція точного вводу")}</h3>
    <p role="status" className={receipt.runner_response_received ? "text-stone-700" : "text-amber-900"}>
      {receipt.runner_response_received
        ? t("An accepted runner response was received.", "Отримано прийняту відповідь runner.")
        : t("No accepted runner response was received.", "Прийняту відповідь runner не отримано.")}
    </p>
    <p role="status" className={identity === "mismatch" ? "text-amber-900" : "text-stone-700"}>
      {identity === "match" ? t("Current code and stdin match the submitted fingerprints.", "Поточний код і stdin відповідають відбиткам надісланого вводу.")
        : identity === "mismatch" ? t("Current input differs from this receipt. It describes an earlier submission.", "Поточний ввід відрізняється від квитанції. Вона описує попереднє надсилання.")
          : identity === "unavailable" ? t("Exact input comparison is unavailable in this browser.", "Точне порівняння вводу недоступне у цьому браузері.")
            : t("Comparing current input…", "Порівнюємо поточний ввід…")}
    </p>
    <dl className="space-y-1 text-xs">
      <div><dt>{t("Submitted code SHA-256", "SHA-256 надісланого коду")}</dt>
        <dd className="select-all font-mono break-all">{receipt.submitted_code_sha256}</dd></div>
      <div><dt>{t("Submitted stdin SHA-256", "SHA-256 надісланого stdin")}</dt>
        <dd className="select-all font-mono break-all">{receipt.submitted_stdin_sha256}</dd></div>
    </dl>
    <p className="text-xs text-stone-600">{t("Fingerprints identify input only. A receipt or match is not proof of correctness, completed tests, or mastery.", "Відбитки лише ідентифікують ввід. Квитанція чи збіг не доводять правильність, проходження тестів або майстерність.")}</p>
  </section>;
}
