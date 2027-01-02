import { expect, test } from "@playwright/test";
import { analyzePackets, composeHandoff, missingIntegrationFields, type IntegrationContract, type Packet } from "../app/(platform)/agent-plan/plan";

const packet = (id: number, scope: string, after: number[] = []): Packet => ({
  id, scope, after, goal: "task", check: "expected result",
});

const contract: IntegrationContract = {
  outcome: "combined result", invariant: "existing API unchanged", acceptance: "combined fixture yields expected rows", evidenceOwner: "self",
};

test("parallel waves respect declared dependencies", () => {
  const plan = [packet(1, "a"), packet(2, "b"), packet(3, "c", [1, 2])];
  expect(analyzePackets(plan).waves).toEqual([[1, 2], [3]]);
  expect(composeHandoff(plan, true, contract)).toContain("not verified");
  expect(composeHandoff(plan, false, contract)).toContain("Етап 2");
});

test("duplicate scopes, cycles, missing dependencies and fields block handoff", () => {
  expect(composeHandoff([packet(1, "a"), packet(2, " a ")], true, contract)).toBeNull();
  expect(analyzePackets([packet(1, "a\na"), packet(2, "b")]).overlaps).toHaveLength(0);
  expect(composeHandoff([packet(1, "a", [2]), packet(2, "b", [1])], true, contract)).toBeNull();
  expect(composeHandoff([packet(1, "a", [8]), packet(2, "b")], true, contract)).toBeNull();
  expect(composeHandoff([packet(1, "a"), { ...packet(2, "b"), check: "" }], true, contract)).toBeNull();
});


test("shared contract and final evidence owner are required for a handoff", () => {
  const packets = [packet(1, "a"), packet(2, "b", [1])];
  expect(missingIntegrationFields(packets, { ...contract, acceptance: " ", evidenceOwner: null })).toEqual(["acceptance", "evidenceOwner"]);
  expect(composeHandoff(packets, true, { ...contract, acceptance: " " })).toBeNull();
  expect(composeHandoff(packets, true, { ...contract, evidenceOwner: 3 })).toBeNull();
  const handoff = composeHandoff(packets, true, { ...contract, evidenceOwner: 2 });
  expect(handoff).toContain("Combined outcome: combined result");
  expect(handoff).toContain("Must remain unchanged: existing API unchanged");
  expect(handoff).toContain("Integrated acceptance check and expected result: combined fixture yields expected rows");
  expect(handoff).toContain("Evidence owner: Agent 2");
  expect(handoff).toContain("not performed");
  expect(handoff!.indexOf("Shared task contract")).toBeLessThan(handoff!.indexOf("Wave 1"));
  expect(handoff!.indexOf("Final integration checkpoint")).toBeGreaterThan(handoff!.indexOf("Wave 2"));
});


test("lexical relative path overlap across agents blocks the proposed handoff", () => {
  const nested = [packet(1, "apps/web/components"), packet(2, "./apps/web/components/Widget.tsx")];
  expect(analyzePackets(nested).pathOverlaps).toEqual([{ kind: "nested", scopes: ["apps/web/components", "apps/web/components/Widget.tsx"], ids: [1, 2] }]);
  expect(composeHandoff(nested, true, contract)).toBeNull();
  const aliases = [packet(1, "./src//api/"), packet(2, "src\\api")];
  expect(analyzePackets(aliases).pathOverlaps).toEqual([{ kind: "equivalent", scopes: ["./src//api/", "src\\api"], ids: [1, 2] }]);
  expect(composeHandoff(aliases, true, contract)).toBeNull();
  expect(composeHandoff([packet(1, "."), packet(2, "src/a.ts")], true, contract)).toBeNull();
});

test("scope comparison respects segment boundaries and deduplicates each agent's own paths", () => {
  const plan = [packet(1, "src/api\n./src/api/\nsrc/api/route.ts"), packet(2, "src/api-old/route.ts")];
  expect(analyzePackets(plan).pathOverlaps).toEqual([]);
  expect(composeHandoff(plan, true, contract)).toContain("Final integration checkpoint");
  const distinct = [packet(1, "src/api"), packet(2, "src/apiv2")];
  expect(analyzePackets(distinct).pathOverlaps).toEqual([]);
});
