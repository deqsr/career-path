import { expect, test } from "@playwright/test";
import { resolveCourseAccess, type CourseAccessNode } from "../app/(platform)/ai-verification-path/courseAccess";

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
