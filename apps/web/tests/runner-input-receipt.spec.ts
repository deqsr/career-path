import { createHash, webcrypto } from "node:crypto";
import { expect, test } from "@playwright/test";
import { isRunnerInputReceipt, verifyRunnerInput } from "../app/(platform)/tasks/[id]/runnerInputReceiptUtils";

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
