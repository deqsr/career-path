import { expect, test } from "@playwright/test";
import { challenges, choiceFeedback } from "../app/review-challenge/cases";

test("both locales have the same cases, choices and answer mapping", () => {
  expect(challenges.en.map(c => [c.id, c.choices.length, c.answer])).toEqual(challenges.uk.map(c => [c.id, c.choices.length, c.answer]));
  for (const locale of ["en", "uk"] as const) for (const c of challenges[locale]) {
    expect(choiceFeedback(c, null)).toBe("missing");
    expect(choiceFeedback(c, 99)).toBe("missing");
    for (let i = 0; i < c.choices.length; i++) expect(choiceFeedback(c, i)).toBe(i === c.answer ? "better" : "review");
    expect(c.explanation.length).toBeGreaterThan(5);
  }
});
