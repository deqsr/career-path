import { expect, test } from "@playwright/test";
import { analyzePackets, composeHandoff, type Packet } from "../app/(platform)/agent-plan/plan";

const packet = (id: number, scope: string, after: number[] = []): Packet => ({
  id, scope, after, goal: "task", check: "expected result",
});

test("parallel waves respect declared dependencies", () => {
  const plan = [packet(1, "a"), packet(2, "b"), packet(3, "c", [1, 2])];
  expect(analyzePackets(plan).waves).toEqual([[1, 2], [3]]);
  expect(composeHandoff(plan, true)).toContain("not verified");
  expect(composeHandoff(plan, false)).toContain("Етап 2");
});

test("duplicate scopes, cycles, missing dependencies and fields block handoff", () => {
  expect(composeHandoff([packet(1, "a"), packet(2, " a ")], true)).toBeNull();
  expect(analyzePackets([packet(1, "a\na"), packet(2, "b")]).overlaps).toHaveLength(0);
  expect(composeHandoff([packet(1, "a", [2]), packet(2, "b", [1])], true)).toBeNull();
  expect(composeHandoff([packet(1, "a", [8]), packet(2, "b")], true)).toBeNull();
  expect(composeHandoff([packet(1, "a"), { ...packet(2, "b"), check: "" }], true)).toBeNull();
});
