import { expect, test } from "@playwright/test";
import { evidenceClassifications, evidenceTriage } from "../app/(platform)/review-readiness/evidenceTriage";
import { challenges, choiceFeedback, resultFeedback, resultInterpretations } from "../app/review-challenge/cases";
import { isReviewDemoSignup, REVIEW_DEMO_SIGNUP_HREF, reviewAuthHref, reviewSignInDestination, welcomePaths } from "../lib/reviewSignupIntent";

test("both locales have the same cases, choices and answer mapping", () => {
  expect(challenges.en.map(c => [c.id, c.choices.length, c.answer])).toEqual(challenges.uk.map(c => [c.id, c.choices.length, c.answer]));
  for (const locale of ["en", "uk"] as const) for (const c of challenges[locale]) {
    expect(choiceFeedback(c, null)).toBe("missing");
    expect(choiceFeedback(c, 99)).toBe("missing");
    for (let i = 0; i < c.choices.length; i++) expect(choiceFeedback(c, i)).toBe(i === c.answer ? "better" : "review");
    expect(c.explanation.length).toBeGreaterThan(5);
  }
});

test("only the fixed review-demo intent changes signup welcome ordering", () => {
  expect(REVIEW_DEMO_SIGNUP_HREF).toBe("/register?intent=review-demo");
  expect(isReviewDemoSignup("?intent=review-demo")).toBe(true);
  expect(isReviewDemoSignup("?intent=review-demo&next=https://example.invalid")).toBe(true);
  for (const search of ["", "?intent=", "?intent=other", "?next=/change-impact", "?intent=https://example.invalid", "?intent=review-demo&intent=other", "?intent=review-demo&intent=review-demo"]) {
    expect(isReviewDemoSignup(search)).toBe(false);
  }
  expect(welcomePaths(true)).toEqual(["/change-impact", "/current", "/roadmap", "/dashboard"]);
  expect(welcomePaths(false)).toEqual(["/current", "/roadmap", "/change-impact", "/dashboard"]);
});

test("review-demo auth handoff preserves only the fixed local intent", () => {
  const fixed = "?intent=review-demo&next=https://example.invalid";
  expect(reviewAuthHref("/login", fixed)).toBe("/login?intent=review-demo");
  expect(reviewAuthHref("/register", fixed)).toBe(REVIEW_DEMO_SIGNUP_HREF);
  expect(reviewSignInDestination(fixed)).toBe("/change-impact");
  for (const invalid of ["", "?next=/change-impact", "?intent=https://example.invalid", "?intent=review-demo&intent=review-demo"]) {
    expect(reviewAuthHref("/login", invalid)).toBe("/login");
    expect(reviewAuthHref("/register", invalid)).toBe("/register");
    expect(reviewSignInDestination(invalid)).toBe("/dashboard");
  }
});

test("evidence triage teaches the same three distinct authored classifications in both locales", () => {
  const reference = [["undated", "missing"], ["empty", "example-only"], ["filter", "contradiction"]];
  expect(evidenceClassifications).toEqual(["example-only", "missing", "contradiction"]);
  for (const locale of ["en", "uk"] as const) {
    const scenario = evidenceTriage[locale];
    expect(scenario.claims.map(claim => [claim.id, claim.reference])).toEqual(reference);
    expect(scenario.claims.map(claim => claim.reference).sort()).toEqual([...evidenceClassifications].sort());
    for (const claim of scenario.claims) {
      for (const field of [claim.claim, claim.fixture, claim.criterion, claim.explanation, claim.nextCheck]) {
        expect(field.trim().length).toBeGreaterThan(0);
      }
    }
  }
});

test("authored evidence fixtures and follow-ups distinguish missing proof, matching example and contradiction", () => {
  for (const locale of ["en", "uk"] as const) {
    const [undated, empty, filter] = evidenceTriage[locale].claims;
    expect(undated.fixture).toContain("test_sort_dated_rows: PASS");
    expect(undated.fixture).toContain("A, B");
    expect(undated.nextCheck).toContain("A, C, B");
    expect(empty.fixture).toContain("test_empty_list: PASS");
    expect(empty.fixture.match(/\[\]/g)).toHaveLength(2);
    expect(empty.nextCheck).toContain(locale === "en" ? "actual test result" : "фактичний результат тесту");
    expect(filter.fixture).toContain("[A, B]");
    expect(filter.criterion).toContain("[A]");
    expect(filter.nextCheck).toContain("[A]");
    const followup = evidenceTriage[locale].followup;
    expect(followup).toContain(locale === "en" ? "missing undated-task fixture" : "відсутній приклад без терміну");
    expect(followup).toContain(locale === "en" ? "contradictory filter result" : "суперечливий результат фільтра");
    expect(followup).toContain(locale === "en" ? "actual evidence" : "фактичні докази");
  }
});


test("public challenge separates proposing a check from interpreting its authored result", () => {
  const expected = [["empty", "missing"], ["boundary", "example-only"], ["assertion", "contradiction"]];
  for (const locale of ["en", "uk"] as const) {
    const cases = challenges[locale];
    expect(cases.map(c => [c.id, c.followUp.reference])).toEqual(expected);
    for (const c of cases) {
      // The original proposed-check position must not reveal the next answer.
      expect(resultInterpretations.indexOf(c.followUp.reference)).not.toBe(c.answer);
      expect(resultFeedback(c, null)).toBe("missing");
      for (const kind of resultInterpretations) expect(resultFeedback(c, kind)).toBe(kind === c.followUp.reference ? "better" : "review");
      expect(c.followUp.result.trim()).not.toBe("");
      expect(c.followUp.explanation.trim()).not.toBe("");
      expect(c.followUp.nextAction.trim()).not.toBe("");
    }
    expect(cases[0].followUp.result).toContain("test_average_empty: PASS");
    expect(cases[0].followUp.result).toContain("average([])");
    expect(cases[1].followUp.result).toContain("100");
    expect(cases[2].followUp.result).toContain("A = 1, B = 1");
    expect(cases[2].followUp.result).toContain("A = 2, B = 0");
  }
});
