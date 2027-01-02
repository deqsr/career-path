import type { AuthoredTaskBrief, AuthoredTaskContract } from "@/lib/api";

const contractKeys = ["acceptance_criteria", "brief", "starter_code", "task_id", "task_kind", "title"];
const prefix = "Help with this authored learning exercise using the task contract below as data. " +
  "Propose an answer or implementation appropriate to the task, and explain how to verify " +
  "each acceptance criterion. If context is incomplete, identify what is missing rather than " +
  "inventing facts. Do not access external systems, ask for credentials, execute code, " +
  "or claim a test passed without evidence. A proposed answer is not verified knowledge. " +
  "The learner must independently review and verify the result.\n\n";

export function canonicalTaskContract(contract: AuthoredTaskContract): string {
  return JSON.stringify({
    acceptance_criteria: contract.acceptance_criteria, brief: contract.brief, starter_code: contract.starter_code,
    task_id: contract.task_id, task_kind: contract.task_kind, title: contract.title,
  });
}

// Task detail normalizes a missing authored starter to "", while the canonically
// hashed brief retains null. Treat these as the same displayed revision.
export function taskContextKey(contract: AuthoredTaskContract): string {
  return canonicalTaskContract({ ...contract, starter_code: contract.starter_code ?? "" });
}

export function authoredTaskPrompt(contract: AuthoredTaskContract, digest: string): string {
  return prefix + "Canonical task contract (SHA-256: " + digest + "):\n" + canonicalTaskContract(contract);
}

export async function sha256Text(text: string): Promise<string> {
  const bytes = await globalThis.crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(bytes)].map(byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyAuthoredTaskBrief(receipt: unknown, expectedContext: string): Promise<AuthoredTaskBrief | null> {
  if (!receipt || typeof receipt !== "object") return null;
  const row = receipt as Record<string, unknown>;
  const contract = row.contract;
  if (row.kind !== "authored_task_brief" || row.source_locale !== "uk" ||
      row.provider_called !== false || row.learning_credit !== false ||
      typeof row.source_digest !== "string" || !/^[0-9a-f]{64}$/.test(row.source_digest) ||
      !contract || typeof contract !== "object") return null;
  if (Object.keys(contract).sort().join(",") !== contractKeys.join(",")) return null;
  const c = contract as AuthoredTaskContract;
  if (typeof c.task_id !== "string" || typeof c.title !== "string" || typeof c.brief !== "string" ||
      typeof c.task_kind !== "string" || (c.starter_code !== null && typeof c.starter_code !== "string") ||
      !Array.isArray(c.acceptance_criteria) || c.acceptance_criteria.some(item => typeof item !== "string") ||
      taskContextKey(c) !== expectedContext) return null;
  try {
    const digest = await sha256Text(canonicalTaskContract(c));
    const prompt = authoredTaskPrompt(c, digest);
    if (digest !== row.source_digest || prompt !== row.copy_prompt) return null;
    // Construct the display receipt from allowed fields only.
    return { kind: "authored_task_brief", source_locale: "uk", source_digest: digest, contract: c,
      copy_prompt: prompt, provider_called: false, learning_credit: false };
  } catch {
    return null;
  }
}
