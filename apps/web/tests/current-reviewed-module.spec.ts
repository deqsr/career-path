import { test, expect } from "@playwright/test";
import { reviewedCurrentModuleText } from "../app/(platform)/current/reviewedModuleText";

const source = { id: "one", title: "Назва", summary: "Опис", sequence: 1 };
const reviewed = { ...source, title: "Module title", summary: "Summary", module_text_locale: "en", unlocked: false };

test("English overlay includes prose only", () => {
  expect(reviewedCurrentModuleText(source, reviewed, "en")).toEqual({ title: "Module title", summary: "Summary" });
  expect(reviewedCurrentModuleText(source, reviewed, "uk")).toBeNull();
});

test("fallback, stale or malformed module response stays canonical", () => {
  for (const result of [null, { ...reviewed, id: "two" }, { ...reviewed, sequence: 2 },
    { ...reviewed, module_text_locale: "uk" }, { ...reviewed, title: "" }, { ...reviewed, summary: "" }]) {
    expect(reviewedCurrentModuleText(source, result, "en")).toBeNull();
  }
});
