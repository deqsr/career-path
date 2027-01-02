import { test, expect } from "@playwright/test";
import { resolveTaskDraft } from "../app/(platform)/tasks/[id]/resolveTaskDraft";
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
