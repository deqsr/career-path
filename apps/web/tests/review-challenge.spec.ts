import { expect, test } from "@playwright/test";
import { challenges, choiceFeedback } from "../app/review-challenge/cases";
import { isReviewDemoSignup, REVIEW_DEMO_SIGNUP_HREF, welcomePaths } from "../lib/reviewSignupIntent";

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
