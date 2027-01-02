import { expect, test } from "@playwright/test";
import { authoredTaskPrompt, canonicalTaskContract, sha256Text, taskContextKey, verifyAuthoredTaskBrief } from "../components/tasks/authoredTaskBrief";

test("canonical task brief validates exact source and excludes untrusted extra fields", async () => {
  const contract = { task_id: "task", title: "Тест", brief: "Authored fixture", task_kind: "code", acceptance_criteria: ["One criterion"], starter_code: null };
  const canonical = '{"acceptance_criteria":["One criterion"],"brief":"Authored fixture","starter_code":null,"task_id":"task","task_kind":"code","title":"Тест"}';
  expect(canonicalTaskContract(contract)).toBe(canonical);
  const digest = await sha256Text(canonical);
  const prompt = authoredTaskPrompt(contract, digest);
  const receipt = { kind: "authored_task_brief", source_locale: "uk", source_digest: digest, contract, copy_prompt: prompt, provider_called: false, learning_credit: false };
  const expected = taskContextKey({ ...contract, starter_code: "" });
  expect((await verifyAuthoredTaskBrief(receipt, expected))?.copy_prompt).toBe(prompt);
  for (const changed of [{ source_digest: "a".repeat(64) }, { source_locale: "en" }, { provider_called: true }, { learning_credit: true },
    { copy_prompt: prompt + " extra" }, { contract: { ...contract, hidden_solution: "x" } }, { contract: { ...contract, title: "changed" } }, { kind: "other" }]) {
    expect(await verifyAuthoredTaskBrief({ ...receipt, ...changed }, expected)).toBe(null);
  }
  expect(await verifyAuthoredTaskBrief(receipt, taskContextKey({ ...contract, task_id: "other" }))).toBe(null);
});
