import { isRunnerInputReceipt, type InputIdentity, type RunnerInputReceipt } from "./runnerInputReceiptUtils";

export const MAX_EXPECTED_STDOUT = 8_000;
export type StdoutExpectation = { code: string; stdout: string };
export type PracticeRun = Partial<RunnerInputReceipt> & {
  executedCode: string;
  status: string;
  exit_code?: number | null;
  stdout: string;
};

export function captureStdoutExpectation(
  recorded: StdoutExpectation | null, submittedCode: string, latestEditorCode: string,
): StdoutExpectation | null {
  if (!recorded || recorded.code !== submittedCode || submittedCode !== latestEditorCode ||
      recorded.stdout.length > MAX_EXPECTED_STDOUT) return null;
  return { code: submittedCode, stdout: recorded.stdout };
}

export type StdoutComparison = "match" | "different" | "unavailable" | "unfinished";

/** This is only an exact text self-check of the returned stdout, not grading. */
export function compareReturnedStdout(
  captured: StdoutExpectation, run: PracticeRun, identity: InputIdentity,
): StdoutComparison {
  if (captured.code !== run.executedCode || identity !== "match" ||
      !isRunnerInputReceipt(run) || !run.runner_response_received ||
      typeof run.stdout !== "string") return "unavailable";
  if (run.status !== "success" || run.exit_code !== 0) return "unfinished";
  return captured.stdout === run.stdout ? "match" : "different";
}
