import type { RetentionAIConnection, RetentionAnswer, RetentionStep } from "@/lib/types";

export type ReviewAiConsent = {
  stepId: string;
  text: string;
  model: string;
  endpoint: string;
  fallback: string | null;
};

type ConnectionSettings = { apiBaseUrl: string; model: string; apiKey: string; fallbacks: string };

// Same conservative shape/credential boundary as the settings storage policy,
// but permits ordinary custom API paths that contain no credential-like data.
function credentialLike(value: string): boolean {
  return /(?:^|[\/.:_-])(?:sk|gh[pousr]|github_pat|xox[baprs]|akia)[_-][a-z0-9]/i.test(value)
    || /(?:^|[\/.:_-])(?:api[-_]?key|access[-_]?token|token|secret|password|bearer|credential)s?(?:$|[\/.:_-])/i.test(value)
    || /(?:^|[\/.:_-])[a-z0-9]{24,}(?:$|[\/.:_-])/i.test(value)
    || /^eyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);
}

function validModel(value: string): boolean {
  return value.length > 0 && value.length <= 160 && /^[A-Za-z0-9][A-Za-z0-9._:/-]*$/.test(value)
    && !value.includes("..") && !value.includes("//") && !credentialLike(value);
}

export function validReviewAiConnection(settings: ConnectionSettings): boolean {
  const endpoint = settings.apiBaseUrl.trim();
  const model = settings.model.trim();
  const fallbacks = settings.fallbacks.split(",").map(value => value.trim()).filter(Boolean);
  if (!validModel(model) || fallbacks.length > 5 || !fallbacks.every(validModel) ||
      !settings.apiKey.trim() || settings.apiKey.length > 512 ||
      endpoint.length > 256 || /[\s%\\?#@]/.test(endpoint)) return false;
  try {
    const url = new URL(endpoint);
    return ["http:", "https:"].includes(url.protocol) && !!url.hostname &&
      !url.username && !url.password && !url.search && !url.hash &&
      !credentialLike(url.hostname) && !credentialLike(url.pathname);
  } catch { return false; }
}


/** Undefined: normal non-AI submission. Null: explicit consent no longer matches. */
export function buildReviewAiPayload(
  kind: "answer" | "dont_remember" | "skip",
  step: Pick<RetentionStep, "id" | "kind">,
  answer: RetentionAnswer | null,
  consent: ReviewAiConsent | undefined,
  settings: ConnectionSettings,
): { ai_consent: true; ai_connection: RetentionAIConnection } | undefined | null {
  if (!consent) return undefined;
  const endpoint = settings.apiBaseUrl.trim(), model = settings.model.trim();
  const fallback = settings.fallbacks.split(",").map(value => value.trim()).filter(Boolean)[0] ?? null;
  if (kind !== "answer" || step.kind !== "short_answer" || answer?.kind !== "short_answer" ||
      consent.stepId !== step.id || answer.text !== consent.text || !answer.text.trim() ||
      !validReviewAiConnection(settings) ||
      consent.endpoint !== endpoint || consent.model !== model || consent.fallback !== fallback) return null;
  return { ai_consent: true, ai_connection: { api_base_url: endpoint, model, api_key: settings.apiKey,
    fallback_models: fallback ? [fallback] : [] } };
}
