import { expect, test } from "@playwright/test";
import { findNoteSourceMatches } from "../components/notes/noteSourceSearch";

test("literal note search preserves exact text and bounds output", () => {
  const hit = findNoteSourceMatches("first\nA.B a+b here\nthird", "a.b").matches[0];
  expect(hit.line).toBe(2);
  expect(hit.match).toBe("A.B");
  expect(hit.after).toBe(" a+b here");
  expect(findNoteSourceMatches("axb", "a.b").matches.length).toBe(0);
  expect(findNoteSourceMatches("one + two", "+").matches[0].match).toBe("+");
  expect(findNoteSourceMatches("Привіт СВІТ", "світ").matches[0].match).toBe("СВІТ");
  const many = findNoteSourceMatches("a ".repeat(11), "a");
  expect(many.matches.length).toBe(10);
  expect(many.more).toBe(true);
  expect(findNoteSourceMatches("a ".repeat(10), "a").more).toBe(false);
  const large = findNoteSourceMatches("x".repeat(80_000) + "target", "target");
  expect(large.matches.length).toBe(0);
  expect(large.sourceTruncated).toBe(true);
  const excerpt = findNoteSourceMatches("x".repeat(200) + "target" + "y".repeat(200), "target").matches[0];
  expect(excerpt.before.length).toBe(64);
  expect(excerpt.after.length).toBe(64);
  expect(excerpt.clippedBefore && excerpt.clippedAfter).toBe(true);
  expect(findNoteSourceMatches("sample", "").matches.length).toBe(0);
  expect(findNoteSourceMatches("sample", "x".repeat(121)).matches.length).toBe(0);
});
