import { expect, test } from "@playwright/test";
import { makeCompactReviewHandoff } from "../app/(platform)/ai-workbench/compactReviewHandoff";
import { reviewDiscardDecision, candidateReviewDiscardDecision, type Brief } from "../app/(platform)/ai-workbench/workflow";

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

test("compact handoff emits only fixed checklist metadata, ignoring unknown and duplicate IDs", () => {
  const privateValues = ["SENTINEL_TASK_GOAL", "SENTINEL_OBSERVATION", "SENTINEL_CODE", "SENTINEL_CREDENTIAL"];
  const text = makeCompactReviewHandoff(["edge", "scope", "scope", ...privateValues], "en");
  expect(text).toBe(makeCompactReviewHandoff(["scope", "edge"], "en"));
  expect(text).toBe([
    "# Manual review checklist",
    "Marked by the learner: 2 of 5. Self-reported; not app-verified evidence or release approval.",
    [
      "- [x] Changes match the goal and contain no unrelated edits.",
      "- [ ] I can explain the data flow and important decisions.",
      "- [ ] I checked the stated acceptance criteria on concrete examples.",
      "- [x] I checked empty, error, and repeated-action cases where relevant.",
      "- [ ] I know how to safely revert the changes.",
    ].join("\n"),
    "Suggested next action: Trace the data flow and explain one key decision in your own words.",
    "Task details, code, and private observations are not included.",
  ].join("\n\n"));
  for (const value of privateValues) expect(text).not.toContain(value);
});

test("compact handoff suggests the first remaining action in checklist order", () => {
  const stages = [
    ["scope", "Compare the changed behavior with the goal"],
    ["understand", "Trace the data flow"],
    ["evidence", "Check one acceptance criterion"],
    ["edge", "Try one relevant empty, error, or repeated-action case"],
    ["rollback", "Explain how you could safely revert"],
  ] as const;
  for (let index = 0; index < stages.length; index++) {
    const checked = stages.filter((_, i) => i !== index).map(([id]) => id).reverse();
    expect(makeCompactReviewHandoff(checked, "en")).toContain("Suggested next action: " + stages[index][1]);
  }
  expect(makeCompactReviewHandoff([], "en")).toContain("Marked by the learner: 0 of 5.");
  expect(makeCompactReviewHandoff([], "uk")).toContain("Пропонована наступна дія: Зістав змінену поведінку");
});

test("all checked still requires a real evidence decision in both locales", () => {
  const all = ["scope", "understand", "evidence", "edge", "rollback"];
  const english = makeCompactReviewHandoff(all, "en");
  expect(english).toContain("Marked by the learner: 5 of 5. Self-reported; not app-verified evidence or release approval.");
  expect(english).toContain("Checked boxes alone do not prove readiness.");
  expect(english).not.toContain("- [ ]");
  const ukrainian = makeCompactReviewHandoff(all, "uk");
  expect(ukrainian).toContain("Позначено учнем: 5 із 5.");
  expect(ukrainian).toContain("Самі позначки не доводять готовність.");
  expect(ukrainian).not.toContain("- [ ]");
});


test("candidate changes invalidate review work without requiring a task change", () => {
  expect(candidateReviewDiscardDecision("patch 1", "patch 1", ["scope"], "Observed")).toBe("unchanged");
  expect(candidateReviewDiscardDecision("patch 1", "patch 2", ["scope"], "")).toBe("confirm");
  expect(candidateReviewDiscardDecision("patch 1", "", [], "Observed")).toBe("confirm");
  expect(candidateReviewDiscardDecision("patch 1", "patch 2", [], " ")).toBe("replace");
  expect(reviewDiscardDecision(brief, { ...brief, goal: "Changed" }, [], "", "patch 1")).toBe("confirm");
  expect(reviewDiscardDecision(brief, { ...brief }, [], "", "patch 1")).toBe("unchanged");
});
