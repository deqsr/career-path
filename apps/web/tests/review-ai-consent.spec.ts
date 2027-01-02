import { expect, test } from "@playwright/test";
import { buildReviewAiConnection, type ReviewAiConsent } from "../components/review/aiConsent";

const step = { id: "fixture-step", kind: "short_answer" } as const;
const answer = { kind: "short_answer", text: "  fixture answer\n" } as const;
const settings = { apiBaseUrl: "https://fixture.invalid/v1", model: "fixture-model",
  apiKey: "fake-key", fallbacks: "fixture-fallback,unused" };
const consent: ReviewAiConsent = { stepId: step.id, text: answer.text, model: settings.model,
  endpoint: settings.apiBaseUrl, fallback: "fixture-fallback" };

test("regular Check, keyboard and other attempts omit any AI connection", () => {
  for (const kind of ["answer", "dont_remember", "skip"] as const) {
    expect(buildReviewAiConnection(kind, step, answer, undefined, settings)).toBeUndefined();
  }
});

test("explicit short-answer consent sends only matching configured connection", () => {
  expect(buildReviewAiConnection("answer", step, answer, consent, settings)).toEqual({
    api_base_url: settings.apiBaseUrl, model: settings.model, api_key: settings.apiKey,
    fallback_models: ["fixture-fallback"],
  });
});

test("stale answer, step, connection, and non-answer actions refuse AI", () => {
  expect(buildReviewAiConnection("answer", step, { ...answer, text: "edited" }, consent, settings)).toBeNull();
  expect(buildReviewAiConnection("answer", { ...step, id: "new" }, answer, consent, settings)).toBeNull();
  expect(buildReviewAiConnection("answer", step, answer, consent, { ...settings, apiBaseUrl: "https://other.invalid" })).toBeNull();
  expect(buildReviewAiConnection("answer", step, answer, consent, { ...settings, model: "other" })).toBeNull();
  expect(buildReviewAiConnection("answer", step, answer, consent, { ...settings, fallbacks: "" })).toBeNull();
  expect(buildReviewAiConnection("answer", step, answer, consent, { ...settings, apiKey: "" })).toBeNull();
  expect(buildReviewAiConnection("skip", step, answer, consent, settings)).toBeNull();
});
