import { expect, test } from "@playwright/test";
import { canRestoreCandidate, isCurrentCandidate, reviewTaskCandidate } from "../components/tasks/candidateReview";

test("candidate comparison is exact and bounded against current code", () => {
  const preview = reviewTaskCandidate("old", "new");
  expect(preview.diff.kind).toBe("changed");
  expect(isCurrentCandidate(preview, "old", "new")).toBe(true);
  expect(isCurrentCandidate(preview, "changed", "new")).toBe(false);
  expect(isCurrentCandidate(preview, "old", "other")).toBe(false);
  expect(reviewTaskCandidate("old", "old").diff.kind).toBe("same");
  expect(reviewTaskCandidate("old", "").diff.kind).toBe("changed");
  expect(reviewTaskCandidate("", "x".repeat(60_001)).diff.kind).toBe("too-large");
  expect(reviewTaskCandidate("x".repeat(120_000), "y").diff.kind).toBe("too-large");
});

test("restore needs the exact unchanged candidate value", () => {
  const restore = { before: "old", after: "new" };
  expect(canRestoreCandidate(restore, "new")).toBe(true);
  expect(canRestoreCandidate(restore, "edited")).toBe(false);
});
