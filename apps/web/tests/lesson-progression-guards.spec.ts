import { expect, test } from "@playwright/test";
import { firstIncompleteStep, LessonRunFence, resolveLessonDraftCode, hasConfirmedLessonCompletion } from "../components/lessons/progressionGuards";

const base = { officialStarter: "new starter", referenceSolution: "reference", isPassed: false, isLessonDone: false };

test("only an untouched known starter is replaced; all learner drafts survive", () => {
  expect(resolveLessonDraftCode({ ...base, savedUser: "old starter", savedStarter: "old starter" })).toBe("new starter");
  expect(resolveLessonDraftCode({ ...base, savedUser: "learner draft", savedStarter: "old starter" })).toBe("learner draft");
  expect(resolveLessonDraftCode({ ...base, savedUser: "server draft", savedStarter: undefined })).toBe("server draft");
  expect(resolveLessonDraftCode({ ...base, savedUser: "", savedStarter: "old starter" })).toBe("");
  expect(resolveLessonDraftCode({ ...base, savedUser: "verified code", savedStarter: "old starter", isPassed: true })).toBe("verified code");
});

test("resume the first incomplete step without claiming mastery", () => {
  const steps = [{}, { micro_task: {} }, {}];
  expect(firstIncompleteStep(steps, { 0: true, 1: true }, {})).toBe(1);
  expect(firstIncompleteStep(steps, { 0: true, 1: true }, { 1: true })).toBe(2);
  expect(firstIncompleteStep(steps, { 0: true, 1: true, 2: true }, { 1: true })).toBe(0);
});

test("invalidate a delayed check on editor/step change without allowing overlapping sends", () => {
  const fence = new LessonRunFence();
  const old = fence.begin()!;
  expect(fence.current(old)).toBe(true);
  expect(fence.begin()).toBeNull();
  fence.invalidate();
  expect(fence.current(old)).toBe(false);
  expect(fence.busy()).toBe(true);
  expect(fence.begin()).toBeNull();
  expect(fence.finish(old)).toBe(true);
  const fresh = fence.begin()!;
  expect(fence.current(fresh)).toBe(true);
  expect(fence.finish(old)).toBe(false);
  expect(fence.current(fresh)).toBe(true);
  expect(fence.finish(fresh)).toBe(true);
  expect(fence.busy()).toBe(false);
});


test("a successful HTTP response alone is not confirmation of durable completion", () => {
  expect(hasConfirmedLessonCompletion({ status: "ok", is_completed: true })).toBe(true);
  expect(hasConfirmedLessonCompletion({ status: "ok" })).toBe(false);
  expect(hasConfirmedLessonCompletion({ status: "ok", is_completed: false })).toBe(false);
  expect(hasConfirmedLessonCompletion({ status: "error", is_completed: true })).toBe(false);
  expect(hasConfirmedLessonCompletion(null)).toBe(false);
});
