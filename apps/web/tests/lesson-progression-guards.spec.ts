import { expect, test } from "@playwright/test";
import { projectPracticeBridgeSnapshot } from "../components/lessons/practiceBridgeSnapshot";
import { readLessonDraftCache } from "../components/lessons/lessonDraftCache";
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

test("lesson draft cache preserves valid partial maps and intentional empty, false and zero values", () => {
  const empty = { userCode: {}, starterCode: {}, theoryRead: {}, microTaskPassed: {}, attempts: {} };
  expect(readLessonDraftCache(() => null)).toEqual({ cache: empty, unreadable: false });
  expect(readLessonDraftCache(() => "{}")).toEqual({ cache: empty, unreadable: false });
  const fields = {
    userCode: { 0: "", 1: "learner code" },
    starterCode: { 0: "starter", 1: "" },
    theoryRead: { 0: false, 2: true },
    microTaskPassed: { 0: true, 1: false },
    attempts: { 0: 0, 2: Number.MAX_SAFE_INTEGER },
  };
  expect(readLessonDraftCache(() => JSON.stringify(fields))).toEqual({ cache: fields, unreadable: false });
  const partial = readLessonDraftCache(() => '{"userCode":{"0":""}}');
  expect(partial).toEqual({ cache: { ...empty, userCode: { 0: "" } }, unreadable: false });
  partial.cache.userCode[0] = "local change";
  expect(readLessonDraftCache(() => '{"userCode":{"0":""}}').cache.userCode[0]).toBe("");
  expect(readLessonDraftCache(() => null).cache).toEqual(empty);
});

test("lesson draft cache reports unreadable storage, JSON and non-record roots without throwing", () => {
  const empty = { userCode: {}, starterCode: {}, theoryRead: {}, microTaskPassed: {}, attempts: {} };
  expect(readLessonDraftCache(() => { throw new Error("fixture storage unavailable"); })).toEqual({ cache: empty, unreadable: true });
  for (const raw of ["", "{", "null", "[]", "false", "0", '"text"']) {
    expect(readLessonDraftCache(() => raw)).toEqual({ cache: empty, unreadable: true });
  }
});

test("lesson draft cache recovers valid entries independently and rejects invalid indices or values", () => {
  const raw = '{"userCode":{"0":"kept","01":"wrong","-1":"wrong","1e0":"wrong","1.0":"wrong","+1":"wrong","1 ":"wrong","9007199254740992":"wrong","9007199254740991":"safe","__proto__":"wrong","constructor":"wrong","2":false},"starterCode":[],"theoryRead":{"0":false,"1":true,"2":"true"},"microTaskPassed":{"0":true,"1":false,"2":1},"attempts":{"0":0,"1":-1,"2":1.5,"3":9007199254740992,"4":"2","5":true,"6":1e309,"7":3},"unknown":{"0":"ignored"}}';
  const result = readLessonDraftCache(() => raw);
  expect(result).toEqual({ unreadable: true, cache: {
    userCode: { 0: "kept", [Number.MAX_SAFE_INTEGER]: "safe" },
    starterCode: {},
    theoryRead: { 0: false, 1: true },
    microTaskPassed: { 0: true, 1: false },
    attempts: { 0: 0, 7: 3 },
  } });
  expect(Object.getPrototypeOf(result.cache.userCode)).toBe(Object.prototype);
  expect(Object.hasOwn(result.cache.userCode, "__proto__")).toBe(false);
  expect(readLessonDraftCache(() => '{"userCode":null,"starterCode":{"0":"kept"},"attempts":{"0":0}}')).toEqual({
    unreadable: true, cache: { userCode: {}, starterCode: { 0: "kept" }, theoryRead: {}, microTaskPassed: {}, attempts: { 0: 0 } },
  });
});

test("practice bridge projects authoritative task access separately from linked lesson completion", () => {
  const raw = {
    id: "module",
    tasks: [
      { id: "open", status: "in_progress", is_unlocked: true, starter_code: "PRIVATE" },
      { id: "locked", status: "not_started", is_unlocked: false },
      { id: "done", status: "completed", is_unlocked: true },
      { id: "unrelated", status: "completed", is_unlocked: true },
    ],
    lessons: [
      { id: "completed", is_completed: true, step_data: "PRIVATE" },
      { id: "unfinished", is_completed: false },
      { id: "unrelated", is_completed: true },
    ],
  };
  expect(projectPracticeBridgeSnapshot(raw, "module", ["open", "locked", "done"], ["completed", "unfinished", "missing"])).toEqual({
    tasks: new Map([
      ["open", { status: "in_progress", unlocked: true }],
      ["locked", { status: "not_started", unlocked: false }],
      ["done", { status: "completed", unlocked: true }],
    ]),
    lessons: new Map([["completed", true], ["unfinished", false]]),
  });
  expect(projectPracticeBridgeSnapshot(raw, "module", ["open"], ["missing"])).toEqual({
    tasks: new Map([["open", { status: "in_progress", unlocked: true }]]), lessons: new Map(),
  });
});

test("practice bridge leaves wrong modules, malformed or ambiguous rows unconfirmed", () => {
  const raw = {
    id: "module",
    tasks: [
      { id: "bad", status: "not_started", is_unlocked: "true" },
      { id: "badStatus", status: "unknown", is_unlocked: true },
      { id: "contradiction", status: "completed", is_unlocked: false },
      { id: "dup", status: "not_started", is_unlocked: false },
      { id: "dup", status: "in_progress", is_unlocked: true },
      { id: "valid", status: "not_started", is_unlocked: false },
    ],
    lessons: [
      { id: "bad", is_completed: "true" }, { id: "dup", is_completed: true },
      { id: "dup", is_completed: false }, { id: "valid", is_completed: true },
    ],
  };
  const taskIds = ["bad", "badStatus", "contradiction", "dup", "valid", "missing"];
  const lessonIds = ["bad", "dup", "valid", "missing"];
  expect(projectPracticeBridgeSnapshot(raw, "module", taskIds, lessonIds)).toEqual({
    tasks: new Map([["valid", { status: "not_started", unlocked: false }]]),
    lessons: new Map([["valid", true]]),
  });
  for (const invalid of [null, {}, [], false, { ...raw, id: "wrong" }, { ...raw, tasks: null }, { ...raw, lessons: {} }]) {
    expect(projectPracticeBridgeSnapshot(invalid, "module", taskIds, lessonIds)).toBeNull();
  }
});
