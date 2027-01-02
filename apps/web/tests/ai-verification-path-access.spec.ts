import { expect, test } from "@playwright/test";
import { resolveCourseAccess, type CourseAccessNode } from "../app/(platform)/ai-verification-path/courseAccess";

import { resolveTaskProgress, summarizePractice } from "../app/(platform)/ai-verification-path/practiceNextStep";

const task = { module: "ai", kind: "task", id: "task-a" } as const;
const lesson = { module: "ai", kind: "lesson", id: "lesson-a" } as const;
const node = (isUnlocked?: boolean): CourseAccessNode => ({
  id: "ai", unlocked: true, lessons: [{ id: "lesson-a", title: "Authored lesson" }],
  tasks: [{ id: "task-a", title: "Authored task", is_unlocked: isUnlocked }],
});

test("old or locked task responses never produce a direct task link", () => {
  expect(resolveCourseAccess([node()], true, task)).toEqual({ status: "task_unknown", href: "/modules/ai" });
  expect(resolveCourseAccess([node(false)], true, task)).toEqual({ status: "task_locked", href: "/modules/ai" });
  expect(resolveCourseAccess([node(true)], true, task)).toEqual({
    status: "available", title: "Authored task", href: "/tasks/task-a",
  });
});

test("module access and exact source identity must also be confirmed", () => {
  expect(resolveCourseAccess([node(true)], false, task)).toEqual({ status: "unknown" });
  expect(resolveCourseAccess(null, true, task)).toEqual({ status: "unknown" });
  expect(resolveCourseAccess([{ ...node(true), unlocked: false }], true, task)).toEqual({ status: "module_locked" });
  expect(resolveCourseAccess([{ ...node(true), id: "wrong-module" }], true, task)).toEqual({ status: "missing" });
  expect(resolveCourseAccess([{ ...node(true), tasks: [{ id: "different", title: "Other", is_unlocked: true }] }], true, task)).toEqual({ status: "missing" });
  expect(resolveCourseAccess([node(true)], true, { ...task, kind: "lesson" })).toEqual({ status: "missing" });
});

test("confirmed lessons use authored title and safe exact links", () => {
  expect(resolveCourseAccess([node()], true, lesson)).toEqual({
    status: "available", title: "Authored lesson", href: "/lessons/lesson-a",
  });
  expect(resolveCourseAccess([node()], true, { ...lesson, id: "different" })).toEqual({ status: "missing" });
  expect(resolveCourseAccess([{ id: "a/b", unlocked: true, tasks: [{ id: "task/a", title: "Exact", is_unlocked: true }] }], true,
    { module: "a/b", kind: "task", id: "task/a" })).toEqual({ status: "available", title: "Exact", href: "/tasks/task%2Fa" });
});

const reference = (id: string, module = "ai") => ({ module, kind: "task" as const, id });
const authoredTask = (id: string, status: unknown, is_unlocked?: boolean, target_lesson_id?: unknown) => ({
  id, title: "Authored " + id, status, is_unlocked, target_lesson_id,
});

test("next practice resumes first, then selects the earliest not-started or unknown accessible task", () => {
  const items = ["completed", "unknown", "pending-b", "pending-a", "started-b", "started-a"].map(id => reference(id));
  const nodes = [{ ...node(), tasks: [
    authoredTask("completed", "completed", true), authoredTask("unknown", undefined, true),
    authoredTask("pending-a", "not_started", true), authoredTask("pending-b", "not_started", true),
    authoredTask("started-a", "in_progress", true), authoredTask("started-b", "in_progress", true),
  ] }];
  expect(summarizePractice(nodes, true, items)?.next).toEqual({
    kind: "task", item: reference("started-b"), href: "/tasks/started-b", title: "Authored started-b", progress: "in_progress",
  });
  const pending = items.filter(item => !item.id.startsWith("started"));
  expect(summarizePractice(nodes, true, pending)?.next).toMatchObject({ item: reference("pending-b"), progress: "not_started" });
  expect(summarizePractice(nodes, true, pending.slice(0, 2))?.next).toMatchObject({ item: reference("unknown"), progress: "unknown" });
  expect(summarizePractice(nodes, true, [items[0]])?.next).toBeNull();
});

test("practice counts deduplicate exact module-task identity and never count lessons or locked progress", () => {
  const items = [reference("shared"), reference("shared"), reference("shared", "other"), lesson,
    reference("locked"), reference("old"), reference("missing"), reference("malformed")];
  const nodes = [{ ...node(), tasks: [
    authoredTask("shared", "completed", true), authoredTask("locked", "completed", false),
    authoredTask("old", "completed"), authoredTask("malformed", "mastered", true),
  ] }, { ...node(), id: "other", tasks: [authoredTask("shared", "in_progress", true)] }];
  expect(summarizePractice(nodes, true, items)).toMatchObject({
    counts: { not_started: 0, in_progress: 1, completed: 1, unknown: 1 },
    available: 3, unavailable: 3,
    next: { item: reference("shared", "other"), progress: "in_progress" },
  });
  for (const id of ["locked", "old", "missing", "malformed"]) expect(resolveTaskProgress(nodes, true, reference(id))).toBe("unknown");
  expect(summarizePractice(nodes, false, items)).toBeNull();
  expect(summarizePractice(null, true, items)).toBeNull();
  expect(resolveTaskProgress(nodes, false, reference("shared"))).toBe("unknown");
});

test("only confirmed locked tasks with an exact accessible same-module prerequisite can suggest a lesson", () => {
  const items = ["unknown", "malformed", "missing-target", "valid"].map(id => reference(id));
  const nodes = [{ ...node(), tasks: [
    authoredTask("unknown", undefined, undefined, "lesson-a"),
    authoredTask("malformed", undefined, false, { id: "lesson-a" }),
    authoredTask("missing-target", undefined, false, "external-lesson"),
    authoredTask("valid", undefined, false, "lesson-a"),
  ] }, { ...node(), id: "other", lessons: [{ id: "external-lesson", title: "External" }] }];
  expect(summarizePractice(nodes, true, items)?.next).toEqual({
    kind: "prerequisite", item: reference("valid"), href: "/lessons/lesson-a", title: "Authored lesson",
  });
  expect(summarizePractice(nodes, true, items.slice(0, 3))?.next).toBeNull();
  expect(summarizePractice([{ ...nodes[0], unlocked: false }, nodes[1]], true, items)?.next).toBeNull();
  expect(summarizePractice(nodes, false, items)).toBeNull();
});
