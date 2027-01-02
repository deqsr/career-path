import { expect, test } from "@playwright/test";
import { reviewDiscardDecision, type Brief } from "../app/(platform)/ai-workbench/workflow";

const brief: Brief = { kind: "feature", goal: "Goal", context: "Context", boundaries: "Boundaries", acceptance: "Check" };

test("unchanged Workbench brief preserves existing review work without confirmation", () => {
  expect(reviewDiscardDecision(brief, { ...brief }, ["scope"], "Observed")).toBe("unchanged");
});

test("every actual brief change requires confirmation when review work exists", () => {
  for (const next of [
    { ...brief, kind: "bug" as const }, { ...brief, goal: "Goal " }, { ...brief, context: "New" },
    { ...brief, boundaries: "New" }, { ...brief, acceptance: "New" },
  ]) {
    expect(reviewDiscardDecision(brief, next, ["scope"], "")).toBe("confirm");
    expect(reviewDiscardDecision(brief, next, [], "Observed")).toBe("confirm");
  }
});

test("changed brief with no review work can replace directly", () => {
  const next = { ...brief, goal: "New goal" };
  expect(reviewDiscardDecision(brief, next, [], "")).toBe("replace");
  expect(reviewDiscardDecision(brief, next, [], " \n ")).toBe("replace");
});
