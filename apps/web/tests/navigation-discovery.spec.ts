import { expect, test } from "@playwright/test";
import { discoverNavigation, matchesNavSearch } from "../components/layout/navigationDiscovery";

test("finds extra tools by English or Ukrainian label, alias, or route", () => {
  expect(discoverNavigation("parallel handoff", "/dashboard", "en").map(i => i.href)).toEqual(["/agent-plan"]);
  expect(discoverNavigation("агентів", "/dashboard", "uk").map(i => i.href)).toEqual(["/agent-plan"]);
  expect(discoverNavigation("/review-readiness", "/dashboard", "uk").map(i => i.href)).toEqual(["/review-readiness"]);
  expect(discoverNavigation("докази", "/dashboard", "uk").map(i => i.href)).toEqual(["/evidence"]);
  expect(discoverNavigation("evide", "/dashboard", "en").map(i => i.href)).toEqual(["/evidence"]);
  expect(discoverNavigation("not-a-known-tool", "/dashboard", "en")).toEqual([]);
  expect(matchesNavSearch("current", "Current lesson", "/current")).toBe(true);
});
test("keeps normal menu compact but exposes the active extra destination", () => {
  expect(discoverNavigation("", "/dashboard", "en")).toEqual([]);
  expect(discoverNavigation("", "/agent-plan", "en").map(i => i.href)).toEqual(["/agent-plan"]);
});

test("finds architecture impact practice and identifies its active route", () => {
  expect(discoverNavigation("architecture dependency", "/dashboard", "en").map(i => i.href)).toEqual(["/change-impact"]);
  expect(discoverNavigation("вплив змін", "/dashboard", "uk").map(i => i.href)).toEqual(["/change-impact"]);
  expect(discoverNavigation("/change-impact", "/dashboard", "uk").map(i => i.href)).toEqual(["/change-impact"]);
  expect(discoverNavigation("", "/change-impact", "en").map(i => i.href)).toEqual(["/change-impact"]);
});

test("finds the curated AI verification path and shows its active destination", () => {
  expect(discoverNavigation("curated path", "/dashboard", "en").map(i => i.href)).toEqual(["/ai-verification-path"]);
  expect(discoverNavigation("маршрут перевірки", "/dashboard", "uk").map(i => i.href)).toEqual(["/ai-verification-path"]);
  expect(discoverNavigation("/ai-verification-path", "/dashboard", "en").map(i => i.href)).toEqual(["/ai-verification-path"]);
  expect(discoverNavigation("", "/ai-verification-path", "uk").map(i => i.href)).toEqual(["/ai-verification-path"]);
});
