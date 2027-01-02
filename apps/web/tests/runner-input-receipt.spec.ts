import { createHash, webcrypto } from "node:crypto";
import { expect, test } from "@playwright/test";
import { isRunnerInputReceipt, verifyRunnerInput } from "../app/(platform)/tasks/[id]/runnerInputReceiptUtils";
import { formatRunReceipt, selectRunReceipt, shareableTaskId } from "../app/(platform)/tasks/[id]/runReceiptExportUtils";

const hex = (text: string) => createHash("sha256").update(text, "utf8").digest("hex");

test("runner receipt matches exact UTF-8 code and stdin, not a correctness result", async () => {
  const code = "print('Привіт 🌱')\n";
  const stdin = "дані\r\n";
  const receipt = { submitted_code_sha256: hex(code), submitted_stdin_sha256: hex(stdin), runner_response_received: false };
  expect(isRunnerInputReceipt(receipt)).toBe(true);
  const subtle = webcrypto.subtle as unknown as SubtleCrypto;
  expect(await verifyRunnerInput(receipt, code, stdin, subtle)).toBe("match");
  expect(await verifyRunnerInput(receipt, code + "\n", stdin, subtle)).toBe("mismatch");
  expect(await verifyRunnerInput(receipt, code, "", subtle)).toBe("mismatch");
});

test("runner receipt fails closed for malformed input or unavailable browser digest", async () => {
  const receipt = { submitted_code_sha256: hex(" "), submitted_stdin_sha256: hex(""), runner_response_received: true };
  expect(isRunnerInputReceipt({ ...receipt, runner_response_received: "yes" })).toBe(false);
  expect(isRunnerInputReceipt({ ...receipt, submitted_code_sha256: "invalid" })).toBe(false);
  expect(await verifyRunnerInput(receipt, " ", "", null)).toBe("unavailable");
  const subtle = webcrypto.subtle as unknown as SubtleCrypto;
  expect(await verifyRunnerInput(receipt, " ", "", subtle)).toBe("match");
  expect(await verifyRunnerInput(receipt, "\uD800", "", subtle)).toBe("unavailable");
});

const receivedRun = {
  submitted_code_sha256: hex("private-code"),
  submitted_stdin_sha256: hex("private-stdin"),
  runner_response_received: true,
  status: "success",
  exit_code: 0,
};

test("shareable runner projection contains only allowlisted response metadata", () => {
  const privateFields = {
    executedCode: "PRIVATE_CODE_SENTINEL",
    stdin: "PRIVATE_STDIN_SENTINEL",
    stdout: "PRIVATE_STDOUT_SENTINEL",
    stderr: "PRIVATE_STDERR_SENTINEL",
    api_key: "PRIVATE_KEY_SENTINEL",
    task_title: "PRIVATE_TITLE_SENTINEL",
    nested: { note: "PRIVATE_NOTE_SENTINEL" },
  };
  const projected = selectRunReceipt({ ...receivedRun, ...privateFields });
  expect(projected).toEqual(receivedRun);
  if (!projected) throw new Error("Expected valid response metadata");
  for (const locale of ["en", "uk"] as const) {
    const text = formatRunReceipt(projected, true, { fingerprints: true }, locale);
    expect(text).not.toContain("PRIVATE_");
    expect(text).toContain(receivedRun.submitted_code_sha256);
    expect(text).toContain(receivedRun.submitted_stdin_sha256);
    expect(text).not.toContain("Task ID:");
    expect(text).not.toContain("ID завдання:");
  }
});

test("shareable runner export rejects unrecognized, unreceived and malformed responses", () => {
  for (const status of ["success", "error", "timeout"]) {
    expect(selectRunReceipt({ ...receivedRun, status })?.status).toBe(status);
  }
  for (const status of ["runner_unavailable", "input_rejected", "unknown", undefined, null]) {
    expect(selectRunReceipt({ ...receivedRun, status })).toBeNull();
  }
  expect(selectRunReceipt({ ...receivedRun, runner_response_received: false })).toBeNull();
  expect(selectRunReceipt({ ...receivedRun, submitted_code_sha256: "invalid" })).toBeNull();
  for (const exit_code of ["0", 1.5, NaN, Infinity, {}, Number.MAX_SAFE_INTEGER + 1]) {
    expect(selectRunReceipt({ ...receivedRun, exit_code })).toBeNull();
  }
  expect(selectRunReceipt({ ...receivedRun, exit_code: null })?.exit_code).toBeNull();
  expect(selectRunReceipt({ ...receivedRun, exit_code: undefined })?.exit_code).toBeUndefined();
});

test("shareable receipt omits optional fingerprints and distinguishes an earlier editor revision", () => {
  const projected = selectRunReceipt(receivedRun);
  if (!projected) throw new Error("Expected valid response metadata");
  for (const locale of ["en", "uk"] as const) {
    const stale = formatRunReceipt(projected, false, { fingerprints: false, taskId: "task-ai-16" }, locale);
    expect(stale).not.toContain(receivedRun.submitted_code_sha256);
    expect(stale).not.toContain(receivedRun.submitted_stdin_sha256);
    expect(stale).toContain("task-ai-16");
    expect(stale).toContain(locale === "en" ? "earlier submission" : "попереднє надсилання");
    expect(stale).toContain(locale === "en" ? "does not establish" : "не підтверджує");
    const invalidId = formatRunReceipt(projected, true, { fingerprints: true, taskId: "task\nPRIVATE_ID_SENTINEL" }, locale);
    expect(invalidId).not.toContain("PRIVATE_ID_SENTINEL");
    expect(invalidId).toContain(locale === "en" ? "matches submitted code" : "відповідає надісланому коду");
  }
  expect(shareableTaskId("task-ai-16")).toBe("task-ai-16");
  for (const invalid of ["", "task/private", "task\nprivate", "x".repeat(129)]) expect(shareableTaskId(invalid)).toBeNull();
});
