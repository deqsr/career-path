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
