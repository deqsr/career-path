import { isRunnerInputReceipt, type RunnerInputReceipt } from "./runnerInputReceiptUtils";

type ReportedStatus = "success" | "error" | "timeout";
export type ExportableRunReceipt = RunnerInputReceipt & {
  runner_response_received: true;
  status: ReportedStatus;
  exit_code?: number | null;
};

/** Explicitly project response metadata; never serialize the whole runner result. */
export function selectRunReceipt(value: unknown): ExportableRunReceipt | null {
  if (!isRunnerInputReceipt(value) || !value.runner_response_received) return null;
  const response = value as RunnerInputReceipt & { status?: unknown; exit_code?: unknown };
  if (response.status !== "success" && response.status !== "error" && response.status !== "timeout") return null;
  const exit = response.exit_code;
  if (exit !== undefined && exit !== null && (typeof exit !== "number" || !Number.isSafeInteger(exit))) return null;
  return {
    submitted_code_sha256: value.submitted_code_sha256,
    submitted_stdin_sha256: value.submitted_stdin_sha256,
    runner_response_received: true,
    status: response.status,
    exit_code: exit as number | null | undefined,
  };
}

export function shareableTaskId(value: string): string | null {
  return /^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/.test(value) ? value : null;
}

// Called only after verifying the receipt against the captured submitted input.
export function formatRunReceipt(receipt: ExportableRunReceipt, currentMatches: boolean, options: {
  fingerprints: boolean;
  taskId?: string;
}, locale: "uk" | "en"): string {
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const taskId = options.taskId && shareableTaskId(options.taskId);
  const lines = [
    t("Local runner response receipt", "Локальна квитанція відповіді runner"),
    ...(taskId ? [t(`Task ID: ${taskId}`, `ID завдання: ${taskId}`)] : []),
    t("Runner response: accepted", "Відповідь runner: прийнята"),
    t(`Reported status: ${receipt.status}`, `Статус відповіді: ${receipt.status}`),
    t(`Exit code: ${receipt.exit_code === undefined ? "not provided" : receipt.exit_code}`,
      `Код виходу: ${receipt.exit_code === undefined ? "не надано" : receipt.exit_code}`),
    t("Submitted input fingerprints match the captured submitted input.", "Відбитки надісланого вводу збігаються із зафіксованим надісланим вводом."),
    t(currentMatches ? "Current editor: matches submitted code." : "Current editor: differs; this receipt describes an earlier submission.",
      currentMatches ? "Поточний редактор: відповідає надісланому коду." : "Поточний редактор: відрізняється; квитанція описує попереднє надсилання."),
    ...(options.fingerprints ? [
      t(`Submitted code SHA-256: ${receipt.submitted_code_sha256}`, `SHA-256 надісланого коду: ${receipt.submitted_code_sha256}`),
      t(`Submitted stdin SHA-256: ${receipt.submitted_stdin_sha256}`, `SHA-256 надісланого stdin: ${receipt.submitted_stdin_sha256}`),
    ] : []),
    t("No code, stdin, stdout or stderr included. This receipt does not establish that execution began, prove correctness, confirm tests or saved progress, or verify mastery.",
      "Код, stdin, stdout і stderr не включено. Ця квитанція не підтверджує початок виконання, правильність, проходження тестів, збереження прогресу чи майстерність."),
  ];
  return lines.join("\n");
}
