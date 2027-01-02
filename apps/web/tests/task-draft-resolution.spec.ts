import { test, expect } from "@playwright/test";
import { resolveTaskDraft } from "../app/(platform)/tasks/[id]/resolveTaskDraft";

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
