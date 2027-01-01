import { ApiError } from "@/lib/api";

const messages = {
  invalid_connection: [
    "Settings rejected. Check the HTTP(S) base URL, exact model ID and key format.",
    "Налаштування відхилено. Перевір базову HTTP(S)-адресу, точний ID моделі та формат ключа.",
  ],
  authorization_rejected: [
    "The provider denied authorization or access. Check the API key and permissions for this model.",
    "Провайдер відхилив авторизацію або доступ. Перевір ключ API та дозволи для цієї моделі.",
  ],
  rate_limited: [
    "The provider returned 429. Check the quota or try again later.",
    "Провайдер повернув 429. Перевір ліміт або повтори пізніше.",
  ],
  model_or_endpoint_not_found: [
    "The provider returned 404. Check both the API base URL and exact model ID.",
    "Провайдер повернув 404. Перевір базову адресу API та точний ID моделі.",
  ],
  provider_unavailable: [
    "The provider returned a server error. Try again later.",
    "Провайдер повернув серверну помилку. Повтори пізніше.",
  ],
  timeout: [
    "The test timed out. Try again when the connection is stable.",
    "Час перевірки вичерпано. Повтори, коли з’єднання стабільне.",
  ],
  invalid_response: [
    "The model did not return the expected JSON. Check whether it supports structured responses.",
    "Модель не повернула очікуваний JSON. Перевір підтримку структурованих відповідей.",
  ],
  missing: [
    "This model test is not available on the current Career Path server.",
    "Цей тест моделі недоступний на поточному сервері Career Path.",
  ],
  unconfirmed: [
    "Result not confirmed. Check provider access, URL, model and quota before retrying.",
    "Результат не підтверджено. Перед повтором перевір доступ провайдера, адресу, модель і ліміт.",
  ],
} as const;

export type ModelFailure = keyof typeof messages;

export function classifyModelFailure(error: unknown): ModelFailure {
  if (!(error instanceof ApiError)) return "unconfirmed";
  // Provider responses are translated to 503 by the model-test API.
  // Local 404/422 retain the older server compatibility behavior.
  if (error.status === 422) return "invalid_connection";
  if (error.status === 404) return "missing";
  if (error.status !== 503) return "unconfirmed";
  switch (error.code) {
    case "authorization_rejected":
    case "rate_limited":
    case "model_or_endpoint_not_found":
    case "provider_unavailable":
    case "timeout":
    case "invalid_response":
      return error.code;
    default:
      return "unconfirmed";
  }
}

export function modelFailureMessage(failure: ModelFailure, english: boolean): string {
  return messages[failure][english ? 0 : 1];
}
