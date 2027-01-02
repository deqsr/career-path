export type NoteBlockType =
  | "heading"
  | "paragraph"
  | "callout"
  | "table"
  | "code"
  | "list"
  | "bullet_list"
  | "checklist";

export interface HeadingBlock {
  id: string;
  type: "heading";
  level: 1 | 2 | 3 | 4;
  text: string;
}

export interface ParagraphBlock {
  id: string;
  type: "paragraph";
  text: string;
}

export interface CalloutBlock {
  id: string;
  type: "callout";
  title: string;
  text: string;
}

export interface TableBlock {
  id: string;
  type: "table";
  headers: string[];
  rows: string[][];
}

export interface CodeBlock {
  id: string;
  type: "code";
  language: string;
  code: string;
}

export type ListStyle = "bullet" | "numbered" | "dash" | "todo";

export interface ListItem {
  id: string;
  text: string;
  checked?: boolean;
  level: number; // 0, 1, 2
}

export interface ListBlock {
  id: string;
  type: "list";
  style: ListStyle;
  items: ListItem[];
}

export interface BulletListBlock {
  id: string;
  type: "bullet_list";
  items: string[];
}

export interface ChecklistBlock {
  id: string;
  type: "checklist";
  items: { text: string; checked: boolean }[];
}

export type NoteBlock =
  | HeadingBlock
  | ParagraphBlock
  | CalloutBlock
  | TableBlock
  | CodeBlock
  | ListBlock
  | BulletListBlock
  | ChecklistBlock;

export function generateBlockId(): string {
  return "b_" + Math.random().toString(36).substring(2, 9);
}

export function parseMarkdownToBlocks(md: string): NoteBlock[] {
  if (!md || !md.trim()) return [];

  const lines = md.split("\n");
  const blocks: NoteBlock[] = [];
  let i = 0;
  const n = lines.length;

  while (i < n) {
    const rawLine = lines[i];
    const trimmed = rawLine.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // 1. Code block
    if (trimmed.startsWith("```")) {
      const lang = trimmed.slice(3).trim() || "python";
      const codeLines: string[] = [];
      i++;
      while (i < n && !lines[i].trim().startsWith("```")) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < n && lines[i].trim().startsWith("```")) {
        i++;
      }
      blocks.push({
        id: generateBlockId(),
        type: "code",
        language: lang,
        code: codeLines.join("\n"),
      });
      continue;
    }

    // 2. Headings (H1, H2, H3, H4)
    if (trimmed.startsWith("#")) {
      const match = trimmed.match(/^(#{1,4})\s+(.*)$/);
      if (match) {
        const level = match[1].length as 1 | 2 | 3 | 4;
        const text = match[2];
        blocks.push({
          id: generateBlockId(),
          type: "heading",
          level,
          text,
        });
        i++;
        continue;
      }
    }

    // 3. Callout (> blockquote)
    if (trimmed.startsWith(">")) {
      const calloutLines: string[] = [];
      while (i < n && lines[i].trim().startsWith(">")) {
        const cLine = lines[i].trim().slice(1).trim();
        calloutLines.push(cLine);
        i++;
      }
      const fullText = calloutLines.join(" ");
      const prefixMatch = fullText.match(/^\*\*(.*?)\*\*:?\s*(.*)$/);
      let title = "";
      let text = fullText;
      if (prefixMatch) {
        title = prefixMatch[1].endsWith(":") ? prefixMatch[1] : `${prefixMatch[1]}:`;
        text = prefixMatch[2];
      }
      blocks.push({
        id: generateBlockId(),
        type: "callout",
        title,
        text,
      });
      continue;
    }

    // 4. Table
    if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
      const tableLines: string[] = [];
      while (i < n && lines[i].trim().startsWith("|") && lines[i].trim().endsWith("|")) {
        tableLines.push(lines[i]);
        i++;
      }
      const cells = tableLines.map(line => line.trim().split("|").slice(1, -1).map(cell => cell.trim()));
      const headers = cells[0];
      // The visual model can only roundtrip plain, rectangular tables with
      // named columns and at least one row. Keep other Markdown verbatim.
      if (cells.length >= 3 && headers.length > 0 && headers.every(Boolean) &&
          cells[1].every(cell => /^-{3,}$/.test(cell)) &&
          cells.every(row => row.length === headers.length) &&
          !tableLines.some(line => line.includes("\\|"))) {
        blocks.push({ id: generateBlockId(), type: "table", headers, rows: cells.slice(2) });
        continue;
      }
      // Preserve ragged tables, escaped pipes, alignment, and ordinary pipe prose.
      blocks.push({ id: generateBlockId(), type: "paragraph", text: tableLines.join("\n") });
      continue;
    }

    // 5. Unified List (Todo checklist, numbered list, dash list, bullet list with indentation levels)
    const isTodo = /^(\s*)[-*]\s+\[([ xX])\]\s*(.*)$/.test(rawLine);
    const isNumbered = /^(\s*)\d+\.\s+(.*)$/.test(rawLine);
    const isDash = /^(\s*)-\s+(.*)$/.test(rawLine) && !isTodo;
    const isBullet = /^(\s*)\*\s+(.*)$/.test(rawLine);

    if (isTodo || isNumbered || isDash || isBullet) {
      const sourceStart = i;
      let currentStyle: ListStyle = isTodo
        ? "todo"
        : isNumbered
        ? "numbered"
        : isDash
        ? "dash"
        : "bullet";

      const items: ListItem[] = [];

      while (i < n) {
        const line = lines[i];
        const trimmedLine = line.trim();
        if (!trimmedLine) break;

        const todoMatch = line.match(/^(\s*)[-*]\s+\[([ xX])\]\s*(.*)$/);
        const numMatch = line.match(/^(\s*)\d+\.\s+(.*)$/);
        const dashMatch = line.match(/^(\s*)-\s+(.*)$/);
        const bulletMatch = line.match(/^(\s*)\*\s+(.*)$/);

        if (todoMatch) {
          const leadingSpaces = todoMatch[1].length;
          const level = Math.min(2, Math.floor(leadingSpaces / 2));
          items.push({
            id: generateBlockId(),
            text: todoMatch[3],
            checked: todoMatch[2].toLowerCase() === "x",
            level,
          });
          if (items.length === 1) currentStyle = "todo";
          i++;
        } else if (numMatch) {
          const leadingSpaces = numMatch[1].length;
          const level = Math.min(2, Math.floor(leadingSpaces / 2));
          items.push({
            id: generateBlockId(),
            text: numMatch[2],
            level,
          });
          if (items.length === 1) currentStyle = "numbered";
          i++;
        } else if (dashMatch) {
          const leadingSpaces = dashMatch[1].length;
          const level = Math.min(2, Math.floor(leadingSpaces / 2));
          items.push({
            id: generateBlockId(),
            text: dashMatch[2],
            level,
          });
          if (items.length === 1) currentStyle = "dash";
          i++;
        } else if (bulletMatch) {
          const leadingSpaces = bulletMatch[1].length;
          const level = Math.min(2, Math.floor(leadingSpaces / 2));
          items.push({
            id: generateBlockId(),
            text: bulletMatch[2],
            level,
          });
          if (items.length === 1) currentStyle = "bullet";
          i++;
        } else {
          break;
        }
      }

      if (items.length > 0) {
        const list: ListBlock = { id: generateBlockId(), type: "list", style: currentStyle, items };
        const source = lines.slice(sourceStart, i).join("\n");
        // Mixed styles, custom numbering, deep nesting and alternate markers
        // cannot all be represented by the visual list model. Never discard them.
        blocks.push(serializeBlocksToMarkdown([list]) === source
          ? list
          : { id: list.id, type: "paragraph", text: source });
        continue;
      }
    }

    // 6. Regular paragraph
    const paraLines: string[] = [];
    while (i < n) {
      const lCurr = lines[i].trim();
      if (
        !lCurr ||
        lCurr.startsWith("#") ||
        lCurr.startsWith(">") ||
        lCurr.startsWith("```") ||
        (lCurr.startsWith("|") && lCurr.endsWith("|")) ||
        /^[-*]\s+/.test(lCurr) ||
        /^\d+\.\s+/.test(lCurr)
      ) {
        break;
      }
      paraLines.push(lines[i]);
      i++;
    }
    // Unrecognized Markdown syntax (for example H5 headings or #hashtags)
    // must remain editable text and must always advance the input cursor.
    if (paraLines.length === 0) {
      paraLines.push(lines[i]);
      i++;
    }
    if (paraLines.length > 0) {
      blocks.push({
        id: generateBlockId(),
        type: "paragraph",
        text: paraLines.join("\n"),
      });
    }
  }

  return blocks;
}

export function serializeBlocksToMarkdown(blocks: NoteBlock[]): string {
  const parts: string[] = [];

  for (const block of blocks) {
    switch (block.type) {
      case "heading": {
        const prefix = "#".repeat(block.level || 2);
        parts.push(`${prefix} ${block.text}`);
        break;
      }
      case "paragraph": {
        if (block.text.trim()) {
          parts.push(block.text);
        }
        break;
      }
      case "callout": {
        const titleFormatted = block.title.trim() ? `**${block.title.trim()}** ` : "";
        const bodyText = block.text.trim();
        if (titleFormatted || bodyText) {
          parts.push(`> ${titleFormatted}${bodyText}`);
        }
        break;
      }
      case "table": {
        const hasHeaders = block.headers.some((h) => h.trim());
        const hasRows = block.rows.some((row) => row.some((c) => c.trim()));
        if (hasHeaders || hasRows) {
          const validHeaders = block.headers.map(
            (h, idx) => h.trim() || `Колонка ${idx + 1}`
          );
          const headerLine = `| ${validHeaders.join(" | ")} |`;
          const sepLine = `| ${validHeaders.map(() => "---").join(" | ")} |`;
          const rowLines = block.rows.map((row) => {
            const padded = validHeaders.map((_, idx) => row[idx] || "");
            return `| ${padded.join(" | ")} |`;
          });
          parts.push([headerLine, sepLine, ...rowLines].join("\n"));
        }
        break;
      }
      case "code": {
        parts.push(`\`\`\`${block.language || "python"}\n${block.code}\n\`\`\``);
        break;
      }
      case "list": {
        const lines = block.items
          .filter((it) => it.text.trim() || block.items.length === 1)
          .map((it, idx) => {
            const indent = "  ".repeat(Math.max(0, Math.min(2, it.level || 0)));
            if (block.style === "todo") {
              return `${indent}- [${it.checked ? "x" : " "}] ${it.text}`;
            } else if (block.style === "numbered") {
              return `${indent}${idx + 1}. ${it.text}`;
            } else if (block.style === "dash") {
              return `${indent}- ${it.text}`;
            } else {
              return `${indent}* ${it.text}`;
            }
          });
        if (lines.length > 0) {
          parts.push(lines.join("\n"));
        }
        break;
      }
      case "bullet_list": {
        const items = block.items.filter((it) => it.trim()).map((it) => `- ${it}`);
        if (items.length > 0) {
          parts.push(items.join("\n"));
        }
        break;
      }
      case "checklist": {
        const items = block.items
          .filter((it) => it.text.trim())
          .map((it) => `- [${it.checked ? "x" : " "}] ${it.text}`);
        if (items.length > 0) {
          parts.push(items.join("\n"));
        }
        break;
      }
    }
  }

  return parts.join("\n\n");
}
