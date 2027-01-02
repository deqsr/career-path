import { expect, test } from "@playwright/test";
import { cases, surfaceFeedback } from "../app/(platform)/change-impact/cases";

test("architecture cases preserve review mapping in both locales", () => {
  expect(cases.en.map(c => [c.id, c.surfaces.map(s => [s.id, s.inspect])])).toEqual(cases.uk.map(c => [c.id, c.surfaces.map(s => [s.id, s.inspect])]));
  for (const locale of ["en", "uk"] as const) for (const c of cases[locale]) for (const s of c.surfaces) {
    expect(surfaceFeedback(s, true)).toBe(s.inspect ? "included" : "unnecessary");
    expect(surfaceFeedback(s, false)).toBe(s.inspect ? "missed" : "excluded");
    expect(s.why.length).toBeGreaterThan(5);
  }
});

test("the conflicting-agent case preserves its clarification rubric across locales", () => {
  const english = cases.en.find(c => c.id === "agent-conflict")?.decision;
  const ukrainian = cases.uk.find(c => c.id === "agent-conflict")?.decision;
  expect(english?.correctId).toBe("clarify");
  expect(ukrainian?.correctId).toBe(english?.correctId);
  expect(english?.options.map(option => option.id)).toEqual(ukrainian?.options.map(option => option.id));
  for (const decision of [english, ukrainian]) {
    expect(decision?.options.filter(option => option.id === decision.correctId)).toHaveLength(1);
    expect(decision?.options.every(option => option.why.length > 5)).toBe(true);
  }
});
