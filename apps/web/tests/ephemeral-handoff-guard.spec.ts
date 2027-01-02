import { expect, test } from "@playwright/test";
import { hasEphemeralHandoffData } from "../hooks/useEphemeralHandoffGuard";

test("blank and untouched example handoffs are not dirty", () => {
  expect(hasEphemeralHandoffData(["", "  "])).toBe(false);
  expect(hasEphemeralHandoffData(["example", "check"], ["example", "check"])).toBe(false);
  expect(hasEphemeralHandoffData(["", ""], ["sample", "check"])).toBe(false);
});

test("entered text, check state and edits to examples are dirty", () => {
  expect(hasEphemeralHandoffData(["", "observation"])).toBe(true);
  expect(hasEphemeralHandoffData(["", "2"])).toBe(true);
  expect(hasEphemeralHandoffData(["example", "edited"], ["example", "check"])).toBe(true);
  expect(hasEphemeralHandoffData(["example"], ["example", "check"])).toBe(true);
});
