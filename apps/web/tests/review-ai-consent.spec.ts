import { expect, test } from "@playwright/test";
import { buildReviewAiPayload, validReviewAiConnection, type ReviewAiConsent } from "../components/review/aiConsent";

const step = { id: "fixture-step", kind: "short_answer" } as const;
const answer = { kind: "short_answer", text: "  fixture answer\n" } as const;
const settings = { apiBaseUrl: "https://fixture.invalid/v1", model: "fixture-model",
  apiKey: "fake-key", fallbacks: "fixture-fallback,unused" };
const consent: ReviewAiConsent = { stepId: step.id, text: answer.text, model: settings.model,
  endpoint: settings.apiBaseUrl, fallback: "fixture-fallback" };

test("regular Check, keyboard and other attempts omit any AI connection", () => {
  for (const kind of ["answer", "dont_remember", "skip"] as const) {
    expect(buildReviewAiPayload(kind, step, answer, undefined, settings)).toBeUndefined();
  }
});

test("explicit short-answer consent sends only matching configured connection", () => {
  expect(buildReviewAiPayload("answer", step, answer, consent, settings)).toEqual({
    ai_consent: true, ai_connection: { api_base_url: settings.apiBaseUrl, model: settings.model, api_key: settings.apiKey,
      fallback_models: ["fixture-fallback"] },
  });
});

test("stale answer, step, connection, and non-answer actions refuse AI", () => {
  expect(buildReviewAiPayload("answer", step, { ...answer, text: "edited" }, consent, settings)).toBeNull();
  expect(buildReviewAiPayload("answer", { ...step, id: "new" }, answer, consent, settings)).toBeNull();
  expect(buildReviewAiPayload("answer", step, answer, consent, { ...settings, apiBaseUrl: "https://other.invalid" })).toBeNull();
  expect(buildReviewAiPayload("answer", step, answer, consent, { ...settings, model: "other" })).toBeNull();
  expect(buildReviewAiPayload("answer", step, answer, consent, { ...settings, fallbacks: "" })).toBeNull();
  expect(buildReviewAiPayload("answer", step, answer, consent, { ...settings, apiKey: "" })).toBeNull();
  expect(buildReviewAiPayload("skip", step, answer, consent, settings)).toBeNull();
});


test("credential-like or malformed connection fields never form an AI payload", () => {
  for (const changed of [
    { model: "sk-fixture-secret" }, { fallbacks: "secret-fixture" },
    { apiBaseUrl: "https://fixture.invalid/v1?token=fake" },
    { apiBaseUrl: "https://user:fake@fixture.invalid/v1" },
    { apiBaseUrl: "not-a-url" }, { model: "invalid model" },
  ]) {
    const invalid = { ...settings, ...changed };
    expect(validReviewAiConnection(invalid)).toBe(false);
    expect(buildReviewAiPayload("answer", step, answer, consent, invalid)).toBeNull();
  }
});
