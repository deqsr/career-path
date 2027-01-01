// These reasons are intentionally limited to the mentor server's sanitized contract.
const reasons = [
  "authorization_rejected",
  "rate_limited",
  "model_or_endpoint_not_found",
  "provider_unavailable",
  "timeout",
  "invalid_response",
  "unconfirmed",
] as const;

export type MentorFallbackReason = (typeof reasons)[number];

export function getMentorFallbackReason(response: {
  model?: string;
  response_kind?: unknown;
  fallback_reason?: unknown;
}): MentorFallbackReason | null {
  // A successful response must never acquire a warning from arbitrary extra fields.
  if (response.response_kind === "rule_based") {
    const known = reasons.find(reason => reason === response.fallback_reason);
    return known ?? "unconfirmed";
  }
  // Older servers and loaded history provide only the existing rule-based marker.
  if (response.model === "rule-based-socratic" ||
      response.model === "rule-based-explanation" ||
      response.model === "mentor-pedagogical-engine") return "unconfirmed";
  return null;
}

export function mentorFallbackMessage(reason: MentorFallbackReason, english: boolean): string {
  switch (reason) {
    case "authorization_rejected":
      return english
        ? "Model requests were rejected with an authorization status. Check your configured credentials and access."
        : "Запити до моделі відхилено зі статусом авторизації. Перевірте облікові дані та права доступу.";
    case "rate_limited":
      return english
        ? "Model requests were rate-limited. Check your provider limits and retry manually later."
        : "Запити до моделі обмежено за частотою. Перевірте ліміти провайдера та повторіть вручну пізніше.";
    case "model_or_endpoint_not_found":
      return english
        ? "The model or endpoint was not found; the server cannot distinguish which. Check both in Settings."
        : "Модель або адресу не знайдено; сервер не може їх розрізнити. Перевірте обидва параметри.";
    case "provider_unavailable":
      return english
        ? "Model requests returned server errors. Check provider availability and retry manually later."
        : "Запити до моделі повернули серверні помилки. Перевірте доступність провайдера та повторіть вручну пізніше.";
    case "timeout":
      return english
        ? "Model requests timed out. Check connectivity and provider availability before retrying."
        : "Час очікування запитів до моделі вичерпано. Перед повтором перевірте зв’язок і доступність провайдера.";
    case "invalid_response":
      return english
        ? "The model response format was not usable. Check model and endpoint compatibility."
        : "Формат відповіді моделі не вдалося використати. Перевірте сумісність моделі та адреси.";
    default:
      return english
        ? "No model response was confirmed; the cause is unknown or was not recorded. Check connectivity and model settings."
        : "Відповідь моделі не підтверджено; причина невідома або не збережена. Перевірте зв’язок і налаштування моделі.";
  }
}
