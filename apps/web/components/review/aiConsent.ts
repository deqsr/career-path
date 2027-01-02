import type { RetentionAIConnection, RetentionAnswer, RetentionStep } from "@/lib/types";

export type ReviewAiConsent = {
  stepId: string;
  text: string;
  model: string;
  endpoint: string;
  fallback: string | null;
};

type ConnectionSettings = { apiBaseUrl: string; model: string; apiKey: string; fallbacks: string };

/** Undefined: normal non-AI submission. Null: explicit consent no longer matches. */
export function buildReviewAiConnection(
  kind: "answer" | "dont_remember" | "skip",
  step: Pick<RetentionStep, "id" | "kind">,
  answer: RetentionAnswer | null,
  consent: ReviewAiConsent | undefined,
  settings: ConnectionSettings,
): RetentionAIConnection | undefined | null {
  if (!consent) return undefined;
  const endpoint = settings.apiBaseUrl.trim(), model = settings.model.trim();
  const fallback = settings.fallbacks.split(",").map(value => value.trim()).filter(Boolean)[0] ?? null;
  if (kind !== "answer" || step.kind !== "short_answer" || answer?.kind !== "short_answer" ||
      consent.stepId !== step.id || answer.text !== consent.text || !answer.text.trim() ||
      !endpoint || !model || !settings.apiKey.trim() ||
      consent.endpoint !== endpoint || consent.model !== model || consent.fallback !== fallback) return null;
  return { api_base_url: endpoint, model, api_key: settings.apiKey,
    fallback_models: fallback ? [fallback] : [] };
}
