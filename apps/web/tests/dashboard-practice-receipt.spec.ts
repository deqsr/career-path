import { expect, test } from "@playwright/test";
import { currentPracticeReceipt } from "../app/(platform)/dashboard/currentPracticeReceipt";

test("current practice count excludes historical completion rows without changing history", () => {
  const raw = { completed_tasks: 4, current_completed_tasks: 3, total_tasks: 3 };
  expect(currentPracticeReceipt(raw)).toEqual({ completed: 3, total: 3 });
  expect(raw.completed_tasks).toBe(4);
  expect(currentPracticeReceipt({ completed_tasks: 2, current_completed_tasks: 1, total_tasks: 3 }))
    .toEqual({ completed: 1, total: 3 });
  expect(currentPracticeReceipt({ completed_tasks: 1, current_completed_tasks: 0, total_tasks: 0 }))
    .toEqual({ completed: 0, total: 0 });
});

test("old, malformed or inconsistent current practice is unconfirmed, never clamped", () => {
  for (const raw of [
    null, false, [], {}, { completed_tasks: 4, total_tasks: 3 },
    { current_completed_tasks: null, total_tasks: 3 },
    { current_completed_tasks: "1", total_tasks: 3 },
    { current_completed_tasks: 1, total_tasks: "3" },
    { current_completed_tasks: -1, total_tasks: 3 },
    { current_completed_tasks: 0, total_tasks: -1 },
    { current_completed_tasks: 1.5, total_tasks: 3 },
    { current_completed_tasks: 1, total_tasks: 3.5 },
    { current_completed_tasks: Number.NaN, total_tasks: 3 },
    { current_completed_tasks: 1, total_tasks: Infinity },
    { current_completed_tasks: 4, total_tasks: 3 },
    { current_completed_tasks: 1, total_tasks: 0 },
  ]) expect(currentPracticeReceipt(raw)).toBeNull();
});
