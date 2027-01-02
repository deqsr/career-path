import { expect, test } from "@playwright/test";
import { parseMarkdownToBlocks, serializeBlocksToMarkdown } from "../components/notes/NoteBlockModel";

test("unsupported headings and prose pipes terminate and preserve their text", () => {
  for (const input of ["##### H5", "###### H6", "#hashtag", "  | prose |  ", "| alpha |\n| beta |"]) {
    const blocks = parseMarkdownToBlocks(input);
    expect(blocks).not.toHaveLength(0);
    expect(serializeBlocksToMarkdown(blocks)).toBe(input);
  }
});

test("supported table and block syntax continue to roundtrip", () => {
  const table = "| A | B |\n| --- | --- |\n| x | y |";
  expect(parseMarkdownToBlocks(table)[0].type).toBe("table");
  for (const input of [table, "### heading", "> tip", "- first\n- second", "```python\nprint(1)\n```"]) {
    expect(serializeBlocksToMarkdown(parseMarkdownToBlocks(input))).toBe(input);
  }
});

test("tables the visual model cannot faithfully represent stay verbatim", () => {
  const inputs = [
    "| A |\n| --- |\n| alpha | hidden |",
    "| A | B |\n| --- | --- |\n| alpha |",
    "| A | B |\n| --- | --- |\n| alpha \\| beta | end |",
    "| A |\n| :---: |\n| alpha |",
    "|  |\n| --- |\n| alpha |",
    "| A |\n| --- |",
    "| A | B |\n| --- |\n| alpha | bet |",
  ];
  for (const input of inputs) {
    const blocks = parseMarkdownToBlocks(input);
    expect(blocks[0].type).toBe("paragraph");
    expect(serializeBlocksToMarkdown(blocks)).toBe(input);
  }
});
