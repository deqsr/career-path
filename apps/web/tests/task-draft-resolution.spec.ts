import { test, expect } from "@playwright/test";
import { resolveTaskDraft } from "../app/(platform)/tasks/[id]/resolveTaskDraft";
import { inspectRunSaveSnapshot } from "../app/(platform)/tasks/[id]/runSaveSnapshotUtils";
import { readTaskProgressAck } from "../app/(platform)/tasks/[id]/taskProgressAck";
import { taskDraftKey } from "../app/(platform)/tasks/[id]/draftIdentity";
import { useAuthStore } from "../lib/store";

const base = { starter: "new template", completed: false, savedCode: null, savedStarter: null };

test("preserves a custom or intentionally empty draft when the template changes", () => {
  expect(resolveTaskDraft({ ...base, savedCode: "my edit", savedStarter: "old template" })).toEqual({ code: "my edit", retainedLocal: true });
  expect(resolveTaskDraft({ ...base, savedCode: "", savedStarter: "old template" })).toEqual({ code: "", retainedLocal: true });
});

test("updates a pristine old starter; keeps custom drafts without starter metadata", () => {
  expect(resolveTaskDraft({ ...base, savedCode: "old template", savedStarter: "old template" })).toEqual({ code: "new template", retainedLocal: false });
  expect(resolveTaskDraft({ ...base, savedCode: "local work" })).toEqual({ code: "local work", retainedLocal: true });
  expect(resolveTaskDraft(base)).toEqual({ code: "new template", retainedLocal: false });
});

test("completed tasks preserve divergent local edits and use server solution only if pristine", () => {
  const completed = { ...base, completed: true, submitted: "server", savedStarter: "new template" };
  expect(resolveTaskDraft({ ...completed, savedCode: "local edit" })).toEqual({ code: "local edit", retainedLocal: true });
  expect(resolveTaskDraft({ ...completed, savedCode: "new template" })).toEqual({ code: "server", retainedLocal: false });
  expect(resolveTaskDraft({ ...completed, savedCode: "server" })).toEqual({ code: "server", retainedLocal: false });
  expect(resolveTaskDraft({ ...base, completed: true, solution: "official" })).toEqual({ code: "official", retainedLocal: false });
  expect(resolveTaskDraft({ ...base, completed: true, submitted: "", solution: "official" })).toEqual({ code: "", retainedLocal: false });
});

test("draft storage key is unavailable without current verified owner and readable session storage", () => {
  const globals = ["window", "localStorage"] as const;
  const originals = new Map(globals.map(name => [name, Object.getOwnPropertyDescriptor(globalThis, name)]));
  const values = new Map<string, string>();
  let storageUnavailable = false;
  const storage = {
    getItem: (key: string) => {
      if (storageUnavailable) throw new Error("fixture storage unavailable");
      return values.get(key) ?? null;
    },
    setItem: (key: string, value: string) => { values.set(key, value); },
    removeItem: (key: string) => { values.delete(key); },
  };
  Object.defineProperty(globalThis, "window", { configurable: true, value: { localStorage: storage } });
  Object.defineProperty(globalThis, "localStorage", { configurable: true, value: storage });
  try {
    useAuthStore.getState().clearAuth();
    useAuthStore.getState().setAuth("fixture-draft-token", "draft@example.invalid");
    const owner = { id: "fixture-owner", token: "fixture-draft-token", epoch: useAuthStore.getState().sessionEpoch };
    const expected = "cp_task_v2:fixture-owner:task-ai-16:code";
    expect(taskDraftKey(owner, "task-ai-16", "code")).toBe(expected);
    expect(taskDraftKey(null, "task-ai-16", "code")).toBeNull();
    storageUnavailable = true;
    expect(taskDraftKey(owner, "task-ai-16", "code")).toBeNull();
    storageUnavailable = false;
    expect(taskDraftKey(owner, "task-ai-16", "code")).toBe(expected);
    useAuthStore.getState().setAuth("fixture-new-token", "other@example.invalid");
    expect(taskDraftKey(owner, "task-ai-16", "code")).toBeNull();
    // Returning to the same token later does not restore the earlier epoch.
    useAuthStore.getState().setAuth("fixture-draft-token", "draft@example.invalid");
    expect(taskDraftKey(owner, "task-ai-16", "code")).toBeNull();
  } finally {
    storageUnavailable = false;
    useAuthStore.getState().clearAuth();
    for (const name of globals) {
      const descriptor = originals.get(name);
      if (descriptor) Object.defineProperty(globalThis, name, descriptor);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});

test("run-save readback projects only the same task status and exact submitted code relationship", () => {
  const taskId = "fixture-task";
  const code = "print('Привіт 🌱')\n";
  const row = { id: taskId, status: "in_progress", submitted_code: code, solution_code: "REFERENCE_CODE", unrelated: "PRIVATE_SENTINEL" };
  for (const status of ["not_started", "in_progress", "completed"]) {
    expect(inspectRunSaveSnapshot({ ...row, status }, taskId, code)).toEqual({ kind: "snapshot", status, code: "matches" });
    expect(inspectRunSaveSnapshot({ ...row, status, submitted_code: code.trimEnd() }, taskId, code)).toEqual({ kind: "snapshot", status, code: "different" });
    expect(inspectRunSaveSnapshot({ ...row, status, submitted_code: null }, taskId, code)).toEqual({ kind: "snapshot", status, code: "missing" });
  }
  expect(inspectRunSaveSnapshot({ ...row, submitted_code: "" }, taskId, "")).toEqual({ kind: "snapshot", status: "in_progress", code: "matches" });
  expect(inspectRunSaveSnapshot({ ...row, submitted_code: null }, taskId, "")).toEqual({ kind: "snapshot", status: "in_progress", code: "missing" });
  for (const invalid of [null, undefined, false, "", [], {}, { ...row, id: "another-task" }, { ...row, status: "unknown" }, { ...row, status: null }, { ...row, submitted_code: undefined }, { ...row, submitted_code: 42 }]) {
    expect(inspectRunSaveSnapshot(invalid, taskId, code)).toEqual({ kind: "unconfirmed" });
  }
});

test("completed readback cannot distinguish a matching canonical reference from saved learner code", () => {
  const taskId = "fixture-task";
  const code = "print('fixture')";
  const row = { id: taskId, status: "completed", submitted_code: code };
  for (const solution_code of [code, undefined, 42, {}]) {
    expect(inspectRunSaveSnapshot({ ...row, solution_code }, taskId, code)).toEqual({ kind: "snapshot", status: "completed", code: "reference_ambiguous" });
  }
  for (const solution_code of ["different reference", null]) {
    expect(inspectRunSaveSnapshot({ ...row, solution_code }, taskId, code)).toEqual({ kind: "snapshot", status: "completed", code: "matches" });
  }
  expect(inspectRunSaveSnapshot({ ...row, submitted_code: "", solution_code: "" }, taskId, "")).toEqual({ kind: "snapshot", status: "completed", code: "reference_ambiguous" });
  expect(inspectRunSaveSnapshot({ ...row, submitted_code: null, solution_code: code }, taskId, code)).toEqual({ kind: "snapshot", status: "completed", code: "missing" });
  expect(inspectRunSaveSnapshot({ ...row, submitted_code: "other code", solution_code: "other code" }, taskId, code)).toEqual({ kind: "snapshot", status: "completed", code: "different" });
  expect(inspectRunSaveSnapshot({ ...row, status: "in_progress", solution_code: code }, taskId, code)).toEqual({ kind: "snapshot", status: "in_progress", code: "matches" });
});

test("task progress acknowledgement requires an exact task ID and confirmed status", () => {
  const taskId = "fixture-task";
  const row = { task_id: taskId, status: "in_progress", xp_awarded: 0, bonus_xp: 50, unrelated: "PRIVATE" };
  for (const status of ["in_progress", "completed"]) {
    for (const xpAwarded of [0, 1, 50, Number.MAX_SAFE_INTEGER]) {
      expect(readTaskProgressAck(taskId, { ...row, status, xp_awarded: xpAwarded })).toEqual({ status, xpAwarded });
    }
  }
  for (const invalid of [null, undefined, false, "", [], {}, { ...row, task_id: "other" }, { ...row, task_id: undefined }, { ...row, task_id: 1 }, { ...row, status: "pending" }, { ...row, status: "not_started" }, { ...row, status: null }, { ...row, status: undefined }]) {
    expect(readTaskProgressAck(taskId, invalid)).toBeNull();
  }
});

test("task progress preserves confirmed status but never infers an XP award from configured rewards", () => {
  const taskId = "fixture-task";
  for (const status of ["in_progress", "completed"]) {
    for (const xp of [null, undefined, "0", false, -1, 1.5, NaN, Infinity, Number.MAX_SAFE_INTEGER + 1, {}, []]) {
      expect(readTaskProgressAck(taskId, { task_id: taskId, status, xp_awarded: xp, bonus_xp: 50 })).toEqual({ status, xpAwarded: null });
    }
  }
  expect(readTaskProgressAck(taskId, { task_id: taskId, status: "in_progress", bonus_xp: 50 })).toEqual({ status: "in_progress", xpAwarded: null });
  expect(readTaskProgressAck(taskId, { task_id: taskId, status: "completed", xp_awarded: 0, bonus_xp: 50 })).toEqual({ status: "completed", xpAwarded: 0 });
});
