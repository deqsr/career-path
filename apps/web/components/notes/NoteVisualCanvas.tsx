"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import {
  NoteBlock,
  HeadingBlock,
  ParagraphBlock,
  CalloutBlock,
  TableBlock,
  CodeBlock,
  ListBlock,
  ListStyle,
  ListItem,
  generateBlockId,
  parseMarkdownToBlocks,
  serializeBlocksToMarkdown,
} from "./NoteBlockModel";
import {
  Heading,
  AlignLeft,
  Lightbulb,
  Table,
  Code2,
  List,
  ListOrdered,
  Minus,
  CheckSquare,
  Square,
  Trash2,
  ArrowUp,
  ArrowDown,
  Copy,
  Check,
  Plus,
  Sparkles,
  Columns,
  Rows,
  Indent,
  Outdent,
  ChevronDown,
} from "lucide-react";

interface NoteVisualCanvasProps {
  markdown: string;
  onChangeMarkdown: (newMarkdown: string) => void;
  onOpenTemplates?: () => void;
}

// Helper to create an empty paragraph with strict typing
function createEmptyParagraph(): ParagraphBlock {
  return { id: generateBlockId(), type: "paragraph", text: "" };
}

// Helper to focus any block's input cleanly
function focusBlockElement(blockId: string, atEnd = true) {
  setTimeout(() => {
    const blockEl = document.querySelector(`[data-block-id="${blockId}"]`);
    if (blockEl) {
      const allInputs = blockEl.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea");
      if (allInputs.length > 0) {
        const targetInput = atEnd ? allInputs[allInputs.length - 1] : allInputs[0];
        targetInput.focus();
        if (atEnd && typeof targetInput.selectionStart === "number") {
          targetInput.selectionStart = targetInput.selectionEnd = targetInput.value.length;
        }
        return;
      }
    }
    const directEl = document.getElementById(`input-${blockId}`) as HTMLInputElement | HTMLTextAreaElement | null;
    if (directEl) {
      directEl.focus();
      if (atEnd && typeof directEl.selectionStart === "number") {
        directEl.selectionStart = directEl.selectionEnd = directEl.value.length;
      }
    }
  }, 25);
}

export function NoteVisualCanvas({
  markdown,
  onChangeMarkdown,
  onOpenTemplates,
}: NoteVisualCanvasProps) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  // Ensure we always have at least 1 editable paragraph so user can type immediately
  const [blocks, setBlocks] = React.useState<NoteBlock[]>(() => {
    const parsed = parseMarkdownToBlocks(markdown);
    return parsed.length > 0
      ? normalizeBlocks(parsed)
      : [createEmptyParagraph()];
  });

  const [headingMenuOpen, setHeadingMenuOpen] = React.useState(false);
  const [listMenuOpen, setListMenuOpen] = React.useState(false);

  React.useEffect(() => {
    const handleGlobalClick = () => {
      setHeadingMenuOpen(false);
      setListMenuOpen(false);
    };
    if (headingMenuOpen || listMenuOpen) {
      window.addEventListener("click", handleGlobalClick);
      return () => window.removeEventListener("click", handleGlobalClick);
    }
  }, [headingMenuOpen, listMenuOpen]);

  const lastSerializedRef = React.useRef(markdown);
  const lastBlocksRef = React.useRef(blocks);

  React.useEffect(() => {
    if (markdown !== lastSerializedRef.current) {
      // Loading or switching a note is not an edit. Preserve its exact source.
      lastSerializedRef.current = markdown;
      const parsed = parseMarkdownToBlocks(markdown);
      const next = parsed.length > 0 ? normalizeBlocks(parsed) : [createEmptyParagraph()];
      lastBlocksRef.current = next;
      setBlocks(next);
      return;
    }
    if (blocks === lastBlocksRef.current) return;
    lastBlocksRef.current = blocks;
    const newMd = serializeBlocksToMarkdown(blocks);
    if (newMd !== lastSerializedRef.current) {
      lastSerializedRef.current = newMd;
      onChangeMarkdown(newMd);
    }
  }, [markdown, blocks, onChangeMarkdown]);

  const handleUpdateBlock = React.useCallback(
    (id: string, updatedBlock: NoteBlock) => {
      setBlocks((prev) => prev.map((b) => (b.id === id ? updatedBlock : b)));
    },
    []
  );

  const handleDeleteBlock = React.useCallback(
    (id: string, focusPrevious = false) => {
      setBlocks((prev) => {
        const idx = prev.findIndex((b) => b.id === id);
        const filtered = prev.filter((b) => b.id !== id);
        const targetList: NoteBlock[] =
          filtered.length > 0
            ? filtered
            : [createEmptyParagraph()];

        if (focusPrevious) {
          if (idx > 0 && prev[idx - 1]) {
            focusBlockElement(prev[idx - 1].id, true);
          } else if (targetList.length > 0) {
            focusBlockElement(targetList[0].id, true);
          }
        }

        return targetList;
      });
    },
    []
  );

  const handleMoveBlock = React.useCallback(
    (index: number, direction: "up" | "down") => {
      setBlocks((prev) => {
        const targetIdx = direction === "up" ? index - 1 : index + 1;
        if (targetIdx < 0 || targetIdx >= prev.length) return prev;
        const copy = [...prev];
        const temp = copy[index];
        copy[index] = copy[targetIdx];
        copy[targetIdx] = temp;
        return copy;
      });
    },
    []
  );

  const insertBlock = React.useCallback(
    (block: NoteBlock, atIndex?: number, autoFocus = true) => {
      setBlocks((prev) => {
        // If the note only has one completely empty paragraph, replace it with the newly chosen block
        if (
          prev.length === 1 &&
          prev[0].type === "paragraph" &&
          !prev[0].text.trim()
        ) {
          if (autoFocus) focusBlockElement(block.id);
          return [block];
        }
        if (atIndex !== undefined && atIndex >= 0) {
          const copy = [...prev];
          copy.splice(atIndex + 1, 0, block);
          if (autoFocus) focusBlockElement(block.id);
          return copy;
        }
        if (autoFocus) focusBlockElement(block.id);
        return [...prev, block];
      });
    },
    []
  );

  // Block inserters
  const addParagraph = (atIndex?: number) => {
    insertBlock(
      {
        id: generateBlockId(),
        type: "paragraph",
        text: "",
      },
      atIndex
    );
  };

  const addHeading = (level: 1 | 2 | 3 | 4 = 2, atIndex?: number) => {
    insertBlock(
      {
        id: generateBlockId(),
        type: "heading",
        level,
        text: "",
      },
      atIndex
    );
  };

  const addCallout = (atIndex?: number) => {
    insertBlock(
      {
        id: generateBlockId(),
        type: "callout",
        title: "",
        text: "",
      },
      atIndex
    );
  };

  const addTable = (atIndex?: number) => {
    insertBlock(
      {
        id: generateBlockId(),
        type: "table",
        headers: ["", "", ""],
        rows: [
          ["", "", ""],
          ["", "", ""],
        ],
      },
      atIndex
    );
  };

  const addCode = (atIndex?: number) => {
    insertBlock(
      {
        id: generateBlockId(),
        type: "code",
        language: "python",
        code: "",
      },
      atIndex
    );
  };

  const addList = (style: ListStyle = "bullet", atIndex?: number) => {
    insertBlock(
      {
        id: generateBlockId(),
        type: "list",
        style,
        items: [{ id: generateBlockId(), text: "", checked: false, level: 0 }],
      },
      atIndex
    );
  };

  return (
    <div className="min-w-0 space-y-4 p-3 sm:p-6">
      {/* Sleek, Compact Top Toolbar (Single-line, minimal, no bulky frames) */}
      <div role="group" aria-label={t("Додати блок нотатки", "Add note block")} className="relative lg:sticky lg:top-0 z-10 min-w-0 bg-white/95 backdrop-blur-md py-1.5 px-2 rounded-xl border border-stone-200/70 shadow-2xs flex flex-wrap items-start justify-between gap-1">
        <div className="flex min-w-0 flex-wrap items-start gap-1">
          <button
            type="button"
            onClick={() => addParagraph()}
            className="min-h-11 min-w-0 px-2 py-1 text-xs text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
            title={t("Додати текст (Tab для відступу)", "Add text (Tab to indent)")}
          >
            <AlignLeft className="w-3.5 h-3.5 text-stone-500" />
            <span>{t("Текст", "Text")}</span>
          </button>

          {/* Heading with level options dropdown */}
          <div className="relative">
            <div className="flex items-center rounded-lg hover:bg-stone-100 transition-colors">
              <button
                type="button"
                onClick={() => addHeading(2)}
                className="min-h-11 min-w-0 px-2 py-1 text-xs text-stone-600 hover:text-stone-900 flex items-center gap-1 cursor-pointer"
                title={t("Додати заголовок (H1-H4)", "Add heading (H1–H4)")}
              >
                <Heading className="w-3.5 h-3.5 text-stone-500" />
                <span>{t("Заголовок", "Heading")}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setHeadingMenuOpen((prev) => !prev);
                  setListMenuOpen(false);
                }}
                className="min-h-11 min-w-11 px-1 py-1 text-stone-500 hover:text-stone-700 cursor-pointer"
                aria-expanded={headingMenuOpen}
                title={t("Обрати рівень заголовка (H1-H4)", "Choose heading level (H1–H4)")}
              >
                <ChevronDown className="w-3 h-3" />
              </button>
            </div>

            {headingMenuOpen && (
              <div
                className="mt-1 flex flex-wrap items-center gap-0.5 bg-stone-900/95 backdrop-blur-md text-white rounded-lg shadow-xl px-1.5 py-1 border border-stone-800 animate-in fade-in duration-100"
                onMouseDown={(e) => e.preventDefault()}
              >
                {([1, 2, 3, 4] as const).map((lvl) => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => {
                      addHeading(lvl);
                      setHeadingMenuOpen(false);
                    }}
                    className="min-h-11 min-w-11 px-2 py-0.5 rounded text-xs font-bold text-stone-300 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                  >
                    H{lvl}
                  </button>
                ))}
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => addCallout()}
            className="min-h-11 min-w-0 px-2 py-1 text-xs text-indigo-700 hover:text-indigo-900 hover:bg-indigo-50 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
            title={t("Додати виділений інсайт", "Add highlighted insight")}
          >
            <Lightbulb className="w-3.5 h-3.5 text-amber-500" />
            <span>{t("Інсайт", "Insight")}</span>
          </button>

          <button
            type="button"
            onClick={() => addTable()}
            className="min-h-11 min-w-0 px-2 py-1 text-xs text-purple-700 hover:text-purple-900 hover:bg-purple-50 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
            title={t("Додати таблицю", "Add table")}
          >
            <Table className="w-3.5 h-3.5 text-purple-600" />
            <span>{t("Таблиця", "Table")}</span>
          </button>

          <button
            type="button"
            onClick={() => addCode()}
            className="min-h-11 min-w-0 px-2 py-1 text-xs text-emerald-700 hover:text-emerald-900 hover:bg-emerald-50 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
            title={t("Додати блок коду", "Add code block")}
          >
            <Code2 className="w-3.5 h-3.5 text-emerald-600" />
            <span>{t("Код", "Code")}</span>
          </button>

          {/* List with style options dropdown */}
          <div className="relative">
            <div className="flex items-center rounded-lg hover:bg-stone-100 transition-colors">
              <button
                type="button"
                onClick={() => addList("bullet")}
                className="min-h-11 min-w-0 px-2 py-1 text-xs text-stone-600 hover:text-stone-900 flex items-center gap-1 cursor-pointer"
                title={t("Додати список (маркований)", "Add bullet list")}
              >
                <List className="w-3.5 h-3.5 text-stone-500" />
                <span>{t("Список", "List")}</span>
              </button>
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  setListMenuOpen((prev) => !prev);
                  setHeadingMenuOpen(false);
                }}
                className="min-h-11 min-w-11 px-1 py-1 text-stone-500 hover:text-stone-700 cursor-pointer"
                aria-expanded={listMenuOpen}
                title={t("Обрати стиль списку", "Choose list style")}
              >
                <ChevronDown className="w-3 h-3" />
              </button>
            </div>

            {listMenuOpen && (
              <div
                className="mt-1 flex flex-wrap items-center gap-1 bg-stone-900/95 backdrop-blur-md text-white rounded-lg shadow-xl px-2 py-1 border border-stone-800 animate-in fade-in duration-100"
                onMouseDown={(e) => e.preventDefault()}
              >
                <button
                  type="button"
                  onClick={() => {
                    addList("bullet");
                    setListMenuOpen(false);
                  }}
                  className="min-h-11 min-w-11 flex items-center justify-center p-1 rounded text-stone-300 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                  title={t("Маркований (•)", "Bulleted (•)")}
                >
                  <List className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addList("numbered");
                    setListMenuOpen(false);
                  }}
                  className="min-h-11 min-w-11 flex items-center justify-center p-1 rounded text-stone-300 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                  title={t("Нумерований (1.)", "Numbered (1.)")}
                >
                  <ListOrdered className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addList("dash");
                    setListMenuOpen(false);
                  }}
                  className="min-h-11 min-w-11 flex items-center justify-center p-1 rounded text-stone-300 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                  title={t("Дефіс (—)", "Dash (—)")}
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    addList("todo");
                    setListMenuOpen(false);
                  }}
                  className="min-h-11 min-w-11 flex items-center justify-center p-1 rounded text-stone-300 hover:text-white hover:bg-stone-800 transition-colors cursor-pointer"
                  title={t("Чек-лист (завдання)", "Checklist (tasks)")}
                >
                  <CheckSquare className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={() => addList("todo")}
            className="min-h-11 min-w-0 px-2 py-1 text-xs text-stone-600 hover:text-stone-900 hover:bg-stone-100 rounded-lg flex items-center gap-1 transition-colors cursor-pointer"
            title={t("Додати чек-лист (завдання)", "Add checklist (tasks)")}
          >
            <CheckSquare className="w-3.5 h-3.5 text-stone-500" />
            <span>{t("Чекліст", "Checklist")}</span>
          </button>
        </div>

        {onOpenTemplates && (
          <div className="flex items-center min-w-0 pl-1">
            <button
              type="button"
              onClick={onOpenTemplates}
              className="min-h-11 px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50/80 hover:bg-amber-100 rounded-lg flex items-center gap-1 transition-colors cursor-pointer border border-amber-200/60"
              title={t("Вибрати готовий інженерний шаблон", "Choose an engineering template")}
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-500" />
              <span>{t("Шаблони", "Templates")}</span>
            </button>
          </div>
        )}
      </div>

      <p className="text-xs text-stone-500">{t("Tab у коді, таблицях та списках зберігає звичні дії редактора. Escape переводить фокус до дій поточного блоку.", "Tab keeps editor shortcuts in code, tables and lists. Escape moves focus to the current block actions.")}</p>
      {/* Blocks List (Natural document flow without clunky nested boxes) */}
      <div className="space-y-3 pt-1">
        {blocks.map((block, idx) => (
          <div
            key={block.id}
            data-block-id={block.id}
            onKeyDownCapture={event => {
              if (event.key === "Escape" && (event.target instanceof HTMLInputElement || event.target instanceof HTMLTextAreaElement)) {
                event.preventDefault();
                event.currentTarget.querySelector<HTMLButtonElement>("[data-block-actions] button:not(:disabled)")?.focus();
              }
            }}
            className="group min-w-0 relative rounded-lg py-1 px-1 transition-colors hover:bg-stone-50/50"
          >
            {/* Block Renderers */}
            <div>
              {block.type === "heading" && (
                <HeadingBlockEditor
                  block={block}
                  onChange={(updated) => handleUpdateBlock(block.id, updated)}
                  onEnter={() => addParagraph(idx)}
                  onDelete={() => handleDeleteBlock(block.id, true)}
                />
              )}

              {block.type === "paragraph" && (
                <ParagraphBlockEditor
                  block={block}
                  isOnlyBlock={blocks.length === 1}
                  onChange={(updated) => handleUpdateBlock(block.id, updated)}
                  onDelete={() => handleDeleteBlock(block.id, true)}
                  canDelete={blocks.length > 1}
                />
              )}

              {block.type === "callout" && (
                <CalloutBlockEditor
                  block={block}
                  onChange={(updated) => handleUpdateBlock(block.id, updated)}
                  onDelete={() => handleDeleteBlock(block.id, true)}
                />
              )}

              {block.type === "table" && (
                <TableBlockEditor
                  block={block}
                  onChange={(updated) => handleUpdateBlock(block.id, updated)}
                  onDelete={() => handleDeleteBlock(block.id, true)}
                />
              )}

              {block.type === "code" && (
                <CodeBlockEditor
                  block={block}
                  onChange={(updated) => handleUpdateBlock(block.id, updated)}
                  onDelete={() => handleDeleteBlock(block.id, true)}
                />
              )}

              {block.type === "list" && (
                <ListBlockEditor
                  block={block}
                  onChange={(updated) => handleUpdateBlock(block.id, updated)}
                  onDeleteBlock={() => handleDeleteBlock(block.id, true)}
                  onBreakOut={() => addParagraph(idx)}
                />
              )}
            </div>
            {/* Subtle Block Hover Actions (Top-right corner, non-intrusive) */}
            <div data-block-actions role="group" aria-label={t("Дії блоку", "Block actions")} className="mt-1 flex items-center gap-1 justify-end">
              <button
                type="button"
                onClick={() => handleMoveBlock(idx, "up")}
                disabled={idx === 0}
                className="min-h-11 min-w-11 flex items-center justify-center rounded-md focus-visible:ring-2 focus-visible:ring-indigo-500 text-stone-500 hover:text-stone-700 disabled:opacity-20 cursor-pointer"
                title={t("Перемістити вище", "Move up")}
              >
                <ArrowUp className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleMoveBlock(idx, "down")}
                disabled={idx === blocks.length - 1}
                className="min-h-11 min-w-11 flex items-center justify-center rounded-md focus-visible:ring-2 focus-visible:ring-indigo-500 text-stone-500 hover:text-stone-700 disabled:opacity-20 cursor-pointer"
                title={t("Перемістити нижче", "Move down")}
              >
                <ArrowDown className="w-3 h-3" />
              </button>
              <button
                type="button"
                onClick={() => handleDeleteBlock(block.id)}
                className="min-h-11 min-w-11 flex items-center justify-center rounded-md focus-visible:ring-2 focus-visible:ring-indigo-500 text-stone-500 hover:text-rose-600 cursor-pointer"
                title={t("Видалити цей блок (також можна клавішею Backspace коли блок порожній)", "Delete this block (also Backspace when empty)")}
              >
                <Trash2 className="w-3 h-3" />
              </button>
            </div>

          </div>
        ))}
      </div>
    </div>
  );
}

// Convert legacy list blocks into unified ListBlock
function normalizeBlocks(blocks: NoteBlock[]): NoteBlock[] {
  return blocks.map((b) => {
    if (b.type === "bullet_list") {
      return {
        id: b.id,
        type: "list",
        style: "bullet",
        items: b.items.map((it) => ({
          id: generateBlockId(),
          text: it,
          level: 0,
        })),
      } as ListBlock;
    }
    if (b.type === "checklist") {
      return {
        id: b.id,
        type: "list",
        style: "todo",
        items: b.items.map((it) => ({
          id: generateBlockId(),
          text: it.text,
          checked: it.checked,
          level: 0,
        })),
      } as ListBlock;
    }
    return b;
  });
}

// ==============================================================================
// 1. Heading Block Editor (Floating H1, H2, H3, H4 bubble menu on focus/click)
// ==============================================================================
function HeadingBlockEditor({
  block,
  onChange,
  onEnter,
  onDelete,
}: {
  block: HeadingBlock;
  onChange: (b: HeadingBlock) => void;
  onEnter: () => void;
  onDelete: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [isFocused, setIsFocused] = React.useState(false);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === "Enter") {
      e.preventDefault();
      onEnter();
    } else if (e.key === "Backspace" && !block.text) {
      e.preventDefault();
      onDelete();
    }
  };

  return (
    <div className="relative group/heading">
      {/* Floating Level Selector (H1, H2, H3, H4) popping up directly above heading */}
      {isFocused && (
        <div
          className="absolute -top-8 left-0 z-30 flex items-center gap-0.5 bg-stone-900/95 backdrop-blur-md text-white rounded-lg shadow-xl px-1.5 py-0.5 border border-stone-800 animate-in fade-in zoom-in-95 duration-100"
          onMouseDown={(e) => e.preventDefault()} // Keeps input focus!
        >
          {([1, 2, 3, 4] as const).map((lvl) => (
            <button
              key={lvl}
              type="button"
              onClick={() => onChange({ ...block, level: lvl })}
              className={`px-2 py-0.5 rounded text-[11px] font-bold transition-all cursor-pointer ${
                (block.level || 2) === lvl
                  ? "bg-white text-stone-900 font-extrabold shadow-xs"
                  : "text-stone-300 hover:text-white hover:bg-stone-800"
              }`}
            >
              H{lvl}
            </button>
          ))}
        </div>
      )}

      <input
        id={`input-${block.id}`}
        type="text"
        value={block.text}
        onFocus={() => setIsFocused(true)}
        onBlur={() => setIsFocused(false)}
        onChange={(e) => onChange({ ...block, text: e.target.value })}
        onKeyDown={handleKeyDown}
        placeholder={t("Заголовок розділу...", "Section heading...")}
        
        className={`w-full bg-transparent border-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 placeholder-stone-300 font-extrabold text-stone-900 ${
          block.level === 1
            ? "text-2xl sm:text-3xl"
            : block.level === 2
            ? "text-xl sm:text-2xl"
            : block.level === 3
            ? "text-lg sm:text-xl font-bold text-stone-800"
            : "text-base sm:text-lg font-bold text-stone-700"
        }`}
      />
    </div>
  );
}

// ==============================================================================
// 2. Paragraph Block Editor (Tabulation support, backspace element deletion)
// ==============================================================================
function ParagraphBlockEditor({
  block,
  isOnlyBlock,
  onChange,
  onDelete,
  canDelete,
}: {
  block: ParagraphBlock;
  isOnlyBlock?: boolean;
  onChange: (b: ParagraphBlock) => void;
  onDelete: () => void;
  canDelete: boolean;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [block.text]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    // 1. Tabulation support
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const val = target.value;
      const updated = val.substring(0, start) + "    " + val.substring(end);
      onChange({ ...block, text: updated });
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      }, 0);
    }
    // 2. Backspace deletes empty block
    else if (e.key === "Backspace" && !block.text && canDelete) {
      e.preventDefault();
      onDelete();
    }
  };

  return (
    <textarea
      id={`input-${block.id}`}
      ref={textareaRef}
      value={block.text}
      onChange={(e) => onChange({ ...block, text: e.target.value })}
      onKeyDown={handleKeyDown}
      placeholder={
        isOnlyBlock
          ? t("Почніть писати текст (Tab для відступу) або скористайтеся панеллю зверху...", "Start typing (Tab to indent) or use the toolbar above...")
          : t("Напишіть текст...", "Write text...")
      }
      rows={1}
      
      className="w-full bg-transparent text-sm sm:text-base text-stone-800 border-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 resize-none leading-relaxed placeholder-stone-400/80 overflow-hidden font-normal"
    />
  );
}

// ==============================================================================
// 3. Callout / Insight Block (Empty by default with placeholders, backspace delete)
// ==============================================================================
function CalloutBlockEditor({
  block,
  onChange,
  onDelete,
}: {
  block: CalloutBlock;
  onChange: (b: CalloutBlock) => void;
  onDelete: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const textareaRef = React.useRef<HTMLTextAreaElement>(null);

  React.useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = `${textareaRef.current.scrollHeight}px`;
    }
  }, [block.text]);

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement | HTMLTextAreaElement>,
    field: "title" | "text"
  ) => {
    if (e.key === "Tab") {
      if (field === "title") {
        e.preventDefault();
        textareaRef.current?.focus();
      } else {
        e.preventDefault();
        const target = e.currentTarget as HTMLTextAreaElement;
        const start = target.selectionStart;
        const end = target.selectionEnd;
        const val = target.value;
        onChange({
          ...block,
          text: val.substring(0, start) + "    " + val.substring(end),
        });
        setTimeout(() => {
          target.selectionStart = target.selectionEnd = start + 4;
        }, 0);
      }
    } else if (e.key === "Backspace" && !block.title && !block.text) {
      e.preventDefault();
      onDelete();
    }
  };

  return (
    <div className="bg-indigo-50/60 border-l-4 border-indigo-600 rounded-r-xl p-3.5 sm:p-4 space-y-1">
      <input
        id={`input-${block.id}`}
        type="text"
        value={block.title}
        onChange={(e) => onChange({ ...block, title: e.target.value })}
        onKeyDown={(e) => handleKeyDown(e, "title")}
        placeholder={t("Суть рішення:", "Core idea:")}
        
        className="font-bold italic text-indigo-950 text-sm sm:text-base bg-transparent border-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 w-full placeholder-indigo-400/70"
      />

      <textarea
        ref={textareaRef}
        value={block.text}
        onChange={(e) => onChange({ ...block, text: e.target.value })}
        onKeyDown={(e) => handleKeyDown(e, "text")}
        placeholder={t("Коротко сформулюйте концепцію в одному реченні...", "Summarize the idea in one sentence...")}
        rows={1}
        
        className="w-full bg-transparent text-xs sm:text-sm text-indigo-900 font-normal leading-relaxed border-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 resize-none placeholder-indigo-300 overflow-hidden"
      />
    </div>
  );
}

// ==============================================================================
// 4. Table Block (Empty columns by default with placeholders, backspace delete, Tab navigation)
// ==============================================================================
function TableBlockEditor({
  block,
  onChange,
  onDelete,
}: {
  block: TableBlock;
  onChange: (b: TableBlock) => void;
  onDelete: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const getHeaderPlaceholder = (cIdx: number) => {
    if (cIdx === 0) return t("Параметр / Варіант", "Parameter / Option");
    if (cIdx === 1) return t("Переваги", "Advantages");
    if (cIdx === 2) return t("Недоліки / Ціна", "Disadvantages / Cost");
    return `${t("Колонка", "Column")} ${cIdx + 1}`;
  };

  const handleHeaderChange = (cIdx: number, val: string) => {
    const newHeaders = [...block.headers];
    newHeaders[cIdx] = val;
    onChange({ ...block, headers: newHeaders });
  };

  const handleCellChange = (rIdx: number, cIdx: number, val: string) => {
    const newRows = block.rows.map((row) => [...row]);
    if (!newRows[rIdx]) newRows[rIdx] = [];
    newRows[rIdx][cIdx] = val;
    onChange({ ...block, rows: newRows });
  };

  const handleAddRow = () => {
    const emptyRow = block.headers.map(() => "");
    onChange({ ...block, rows: [...block.rows, emptyRow] });
  };

  const handleRemoveRow = () => {
    if (block.rows.length <= 1) return;
    onChange({ ...block, rows: block.rows.slice(0, -1) });
  };

  const handleAddColumn = () => {
    const newHeaders = [...block.headers, ""];
    const newRows = block.rows.map((r) => [...r, ""]);
    onChange({ ...block, headers: newHeaders, rows: newRows });
  };

  const handleRemoveColumn = () => {
    if (block.headers.length <= 1) return;
    const newHeaders = block.headers.slice(0, -1);
    const newRows = block.rows.map((r) => r.slice(0, -1));
    onChange({ ...block, headers: newHeaders, rows: newRows });
  };

  const handleKeyDown = (
    e: React.KeyboardEvent,
    isHeader: boolean,
    rIdx: number,
    cIdx: number
  ) => {
    const isTableEmpty =
      block.headers.every((h) => !h.trim()) &&
      block.rows.every((row) => row.every((c) => !c.trim()));

    if (e.key === "Backspace" && isTableEmpty) {
      e.preventDefault();
      onDelete();
      return;
    }

    if (e.key === "Tab") {
      if (isHeader && cIdx === 0 && e.shiftKey) return;
      e.preventDefault();
      const colCount = block.headers.length;
      const rowCount = block.rows.length;

      if (!e.shiftKey) {
        if (isHeader) {
          if (cIdx < colCount - 1) {
            document.getElementById(`th-${block.id}-${cIdx + 1}`)?.focus();
          } else {
            document.getElementById(`td-${block.id}-0-0`)?.focus();
          }
        } else {
          if (cIdx < colCount - 1) {
            document.getElementById(`td-${block.id}-${rIdx}-${cIdx + 1}`)?.focus();
          } else if (rIdx < rowCount - 1) {
            document.getElementById(`td-${block.id}-${rIdx + 1}-0`)?.focus();
          } else {
            // Last cell: auto add new row and focus it!
            handleAddRow();
            setTimeout(() => {
              document.getElementById(`td-${block.id}-${rIdx + 1}-0`)?.focus();
            }, 20);
          }
        }
      } else {
        if (isHeader) {
          if (cIdx > 0) {
            document.getElementById(`th-${block.id}-${cIdx - 1}`)?.focus();
          }
        } else {
          if (cIdx > 0) {
            document.getElementById(`td-${block.id}-${rIdx}-${cIdx - 1}`)?.focus();
          } else if (rIdx > 0) {
            document.getElementById(`td-${block.id}-${rIdx - 1}-${colCount - 1}`)?.focus();
          } else {
            document.getElementById(`th-${block.id}-${colCount - 1}`)?.focus();
          }
        }
      }
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="rounded-xl border border-stone-200 overflow-hidden shadow-2xs bg-white text-xs sm:text-sm">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-stone-50/90 border-b border-stone-200 text-stone-900 font-bold">
                {block.headers.map((h, cIdx) => (
                  <th key={cIdx} className="p-2.5 border-r border-stone-200 last:border-r-0">
                    <input
                      id={`th-${block.id}-${cIdx}`}
                      aria-label={t(`Заголовок колонки ${cIdx + 1}`, `Column ${cIdx + 1} heading`)}
                      type="text"
                      value={h}
                      onChange={(e) => handleHeaderChange(cIdx, e.target.value)}
                      onKeyDown={(e) => handleKeyDown(e, true, 0, cIdx)}
                      placeholder={getHeaderPlaceholder(cIdx)}
                      
                      className="w-full bg-transparent font-bold text-stone-900 border-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 placeholder-stone-400"
                    />
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {block.rows.map((row, rIdx) => (
                <tr
                  key={rIdx}
                  className="border-b border-stone-100 last:border-b-0 hover:bg-stone-50/40"
                >
                  {block.headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      className="p-2.5 border-r border-stone-100 last:border-r-0 text-stone-700"
                    >
                      <input
                        id={`td-${block.id}-${rIdx}-${cIdx}`}
                        aria-label={t(`Рядок ${rIdx + 1}, колонка ${cIdx + 1}`, `Row ${rIdx + 1}, column ${cIdx + 1}`)}
                        type="text"
                        value={row[cIdx] || ""}
                        onChange={(e) => handleCellChange(rIdx, cIdx, e.target.value)}
                        onKeyDown={(e) => handleKeyDown(e, false, rIdx, cIdx)}
                        placeholder={t("Введіть значення...", "Enter a value...")}
                        
                        className="w-full bg-transparent text-stone-800 border-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 placeholder-stone-300"
                      />
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Sleek Table Controls */}
      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-stone-500 pt-0.5">
        <button
          type="button"
          onClick={handleAddRow}
          className="hover:text-stone-900 hover:bg-stone-100 px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors"
        >
          <Rows className="w-3 h-3 text-stone-400" />
          <span>{t("+ Рядок", "+ Row")}</span>
        </button>
        <button
          type="button"
          onClick={handleAddColumn}
          className="hover:text-stone-900 hover:bg-stone-100 px-2 py-0.5 rounded flex items-center gap-1 cursor-pointer transition-colors"
        >
          <Columns className="w-3 h-3 text-stone-400" />
          <span>{t("+ Колонка", "+ Column")}</span>
        </button>
        {block.rows.length > 1 && (
          <button
            type="button"
            onClick={handleRemoveRow}
            className="text-stone-400 hover:text-rose-600 px-2 py-0.5 rounded cursor-pointer transition-colors"
          >
            {t("Видалити рядок", "Delete row")}
          </button>
        )}
        {block.headers.length > 1 && (
          <button
            type="button"
            onClick={handleRemoveColumn}
            className="text-stone-400 hover:text-rose-600 px-2 py-0.5 rounded cursor-pointer transition-colors"
          >
            {t("Видалити колонку", "Delete column")}
          </button>
        )}
      </div>
    </div>
  );
}

// ==============================================================================
// 5. Code Block Editor (Tab indentation, backspace delete)
// ==============================================================================
function CodeBlockEditor({
  block,
  onChange,
  onDelete,
}: {
  block: CodeBlock;
  onChange: (b: CodeBlock) => void;
  onDelete: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [copyReceipt, setCopyReceipt] = React.useState<{ code: string; status: "copied" | "manual" } | null>(null);
  const copyState = copyReceipt?.code === block.code ? copyReceipt.status : null;
  const copied = copyState === "copied";
  const codeRef = React.useRef<HTMLTextAreaElement>(null);
  const copyButton = React.useRef<HTMLButtonElement>(null);
  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(block.code);
      setCopyReceipt({ code: block.code, status: "copied" });
    } catch {
      setCopyReceipt({ code: block.code, status: "manual" });
      if (document.activeElement === copyButton.current || document.activeElement === document.body) { codeRef.current?.focus(); codeRef.current?.select(); }
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const val = target.value;
      const updated = val.substring(0, start) + "    " + val.substring(end);
      onChange({ ...block, code: updated });
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 4;
      }, 0);
    } else if (e.key === "Backspace" && !block.code) {
      e.preventDefault();
      onDelete();
    }
  };

  return (
    <div className="bg-[#18181b] rounded-xl border border-stone-800 shadow-md overflow-hidden">
      {/* Mac Terminal Header */}
      <div className="flex flex-wrap items-center justify-between gap-2 px-3 py-2 bg-[#202023] border-b border-stone-800">
        <div className="flex items-center gap-2.5">
          <div className="flex items-center gap-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" />
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" />
          </div>

          <div className="flex items-center gap-1 text-stone-400 font-mono text-[11px]">
            <span className="text-stone-500">&gt;_</span>
            <select
              aria-label={t("Мова коду", "Code language")}
              value={block.language}
              onChange={(e) => onChange({ ...block, language: e.target.value })}
              className="min-h-11 bg-transparent text-stone-300 font-mono text-[11px] uppercase font-bold focus:outline-none cursor-pointer"
            >
              <option value="python" className="bg-[#202023] text-white">PYTHON</option>
              <option value="bash" className="bg-[#202023] text-white">BASH</option>
              <option value="sql" className="bg-[#202023] text-white">SQL</option>
              <option value="javascript" className="bg-[#202023] text-white">JAVASCRIPT</option>
              <option value="typescript" className="bg-[#202023] text-white">TYPESCRIPT</option>
              <option value="json" className="bg-[#202023] text-white">JSON</option>
              <option value="yaml" className="bg-[#202023] text-white">YAML</option>
            </select>
          </div>
        </div>

        <button
          type="button"
          ref={copyButton}
          onClick={handleCopy}
          className="min-h-11 flex items-center gap-1 text-[11px] text-stone-400 hover:text-stone-200 transition-colors cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-3 h-3 text-emerald-400" />
              <span className="text-emerald-400 font-medium">{t("Скопійовано!", "Copied!")}</span>
            </>
          ) : (
            <>
              <Copy className="w-3 h-3" />
              <span>{t("Копіювати код", "Copy code")}</span>
            </>
          )}
        </button>
      </div>

      <p role="status" className="px-3 text-xs text-stone-300">{copyState === "manual" ? t("Буфер недоступний. Виділіть код і скопіюйте вручну.", "Clipboard unavailable. Select and copy code manually.") : copied ? t("Код скопійовано.", "Code copied.") : ""}</p>
      <textarea
        ref={codeRef}
        aria-label={t("Блок коду", "Code block")}
        id={`input-${block.id}`}
        value={block.code}
        onChange={(e) => onChange({ ...block, code: e.target.value })}
        onKeyDown={handleKeyDown}
        rows={Math.max(3, (block.code ? block.code.split("\n").length : 0) + 1)}
        placeholder={t("# Введіть або вставте код тут (Tab для відступу)...", "# Enter or paste code here (Tab to indent)...")}
        
        className="w-full p-3 font-mono text-xs text-emerald-300 bg-transparent border-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 resize-y leading-relaxed placeholder-stone-600"
      />
    </div>
  );
}

// ==============================================================================
// 6. Unified Super List Block Editor
// Supports:
// - Multiple styles: Bullet (•), Numbered (1.), Dash (—), Todo (☑)
// - Floating bubble icon toolbar directly above the list when focused
// - Indentation levels (Level 0, 1, 2) via Tab / Shift+Tab or toolbar icons
// - Enter creates next item automatically and focuses it
// - Backspace outdents, deletes empty items, or deletes list block entirely
// ==============================================================================
function ListBlockEditor({
  block,
  onChange,
  onDeleteBlock,
  onBreakOut,
}: {
  block: ListBlock;
  onChange: (b: ListBlock) => void;
  onDeleteBlock: () => void;
  onBreakOut: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [focusedIdx, setFocusedIdx] = React.useState<number | null>(null);

  // Indent / Outdent item at index
  const handleIndent = (idx: number, delta: number) => {
    const items = [...block.items];
    const currentLevel = items[idx].level || 0;
    const newLevel = Math.max(0, Math.min(2, currentLevel + delta));
    if (newLevel !== currentLevel) {
      items[idx] = { ...items[idx], level: newLevel };
      onChange({ ...block, items });
    }
  };

  const handleToggleChecked = (idx: number) => {
    const items = [...block.items];
    items[idx] = { ...items[idx], checked: !items[idx].checked };
    onChange({ ...block, items });
  };

  const handleItemTextChange = (idx: number, val: string) => {
    const items = [...block.items];
    items[idx] = { ...items[idx], text: val };
    onChange({ ...block, items });
  };

  const handleKeyDown = (
    e: React.KeyboardEvent<HTMLInputElement>,
    idx: number
  ) => {
    const item = block.items[idx];

    // 1. Tabulation: Indent / Outdent
    if (e.key === "Tab") {
      e.preventDefault();
      if (e.shiftKey) {
        handleIndent(idx, -1);
      } else {
        handleIndent(idx, 1);
      }
    }
    // 2. Enter: continue list or break out if empty
    else if (e.key === "Enter") {
      e.preventDefault();
      // If current item is empty:
      if (!item.text.trim()) {
        if ((item.level || 0) > 0) {
          // Outdent instead of breaking out
          handleIndent(idx, -1);
        } else {
          // Break out into new paragraph
          if (block.items.length > 1) {
            const items = block.items.filter((_, i) => i !== idx);
            onChange({ ...block, items });
          }
          onBreakOut();
        }
        return;
      }

      // Normal Enter: Insert new item at idx + 1 with the same indentation level
      const newItem: ListItem = {
        id: generateBlockId(),
        text: "",
        checked: false,
        level: item.level || 0,
      };
      const items = [...block.items];
      items.splice(idx + 1, 0, newItem);
      onChange({ ...block, items });

      setTimeout(() => {
        const nextInput = document.getElementById(`list-input-${block.id}-${newItem.id}`);
        nextInput?.focus();
      }, 15);
    }
    // 3. Backspace: delete item or outdent or delete block
    else if (e.key === "Backspace") {
      const target = e.currentTarget;
      const isAtStart = target.selectionStart === 0 && target.selectionEnd === 0;

      if (!item.text || isAtStart) {
        if ((item.level || 0) > 0) {
          e.preventDefault();
          handleIndent(idx, -1);
          return;
        }

        if (!item.text) {
          e.preventDefault();
          if (block.items.length <= 1) {
            // Only 1 empty item left -> delete the entire list block!
            onDeleteBlock();
          } else {
            // Multiple items -> remove this empty item and focus previous item
            const prevId = block.items[idx - 1]?.id;
            const items = block.items.filter((_, i) => i !== idx);
            onChange({ ...block, items });
            if (prevId) {
              setTimeout(() => {
                const prevInput = document.getElementById(
                  `list-input-${block.id}-${prevId}`
                ) as HTMLInputElement | null;
                if (prevInput) {
                  prevInput.focus();
                  prevInput.selectionStart = prevInput.selectionEnd = prevInput.value.length;
                }
              }, 15);
            }
          }
        }
      }
    }
  };

  // Compute numbered prefixes dynamically per level
  const getNumberPrefix = (currentIdx: number): string => {
    const targetLevel = block.items[currentIdx]?.level || 0;
    let count = 0;
    for (let i = 0; i <= currentIdx; i++) {
      const itLevel = block.items[i]?.level || 0;
      if (itLevel < targetLevel) {
        count = 0;
      } else if (itLevel === targetLevel) {
        count++;
      }
    }

    if (targetLevel === 0) return `${count}.`;
    if (targetLevel === 1) {
      const letters = "abcdefghijklmnopqrstuvwxyz";
      return `${letters[(count - 1) % 26]}.`;
    }
    const romans = ["i", "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x"];
    return `${romans[(count - 1) % 10]}.`;
  };

  return (
    <div className="relative group/list space-y-1">
      {/* Floating Toolbar above list when focused (Switcher for Bullet, Numbered, Dash, Todo + Indent/Outdent) */}
      {focusedIdx !== null && (
        <div
          className="absolute -top-9 left-0 z-30 flex items-center gap-1 bg-stone-900/95 backdrop-blur-md text-white rounded-lg shadow-xl px-2 py-1 border border-stone-800 animate-in fade-in zoom-in-95 duration-100"
          onMouseDown={(e) => e.preventDefault()} // Keeps input focus alive!
        >
          <button
            type="button"
            onClick={() => onChange({ ...block, style: "bullet" })}
            className={`p-1 rounded text-xs flex items-center gap-1 font-medium transition-colors cursor-pointer ${
              block.style === "bullet"
                ? "bg-white/25 text-white font-bold"
                : "text-stone-300 hover:text-white"
            }`}
            title={t("Маркований список (•)", "Bullet list (•)")}
          >
            <List className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onChange({ ...block, style: "numbered" })}
            className={`p-1 rounded text-xs flex items-center gap-1 font-medium transition-colors cursor-pointer ${
              block.style === "numbered"
                ? "bg-white/25 text-white font-bold"
                : "text-stone-300 hover:text-white"
            }`}
            title={t("Нумерований список (1. a. i.)", "Numbered list (1. a. i.)")}
          >
            <ListOrdered className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onChange({ ...block, style: "dash" })}
            className={`p-1 rounded text-xs flex items-center gap-1 font-medium transition-colors cursor-pointer ${
              block.style === "dash"
                ? "bg-white/25 text-white font-bold"
                : "text-stone-300 hover:text-white"
            }`}
            title={t("Список з дефісом (—)", "Dash list (—)")}
          >
            <Minus className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onChange({ ...block, style: "todo" })}
            className={`p-1 rounded text-xs flex items-center gap-1 font-medium transition-colors cursor-pointer ${
              block.style === "todo"
                ? "bg-white/25 text-white font-bold"
                : "text-stone-300 hover:text-white"
            }`}
            title={t("Чек-лист (завдання)", "Checklist (tasks)")}
          >
            <CheckSquare className="w-3.5 h-3.5" />
          </button>

          <div className="w-px h-3.5 bg-stone-700 mx-0.5" />

          <button
            type="button"
            onClick={() => handleIndent(focusedIdx, -1)}
            disabled={(block.items[focusedIdx]?.level || 0) === 0}
            className="min-h-11 min-w-11 flex items-center justify-center p-1 rounded text-stone-300 hover:text-white disabled:opacity-20 cursor-pointer"
            title={t("Зменшити відступ (Shift+Tab)", "Outdent (Shift+Tab)")}
          >
            <Outdent className="w-3.5 h-3.5" />
          </button>

          <button
            type="button"
            onClick={() => handleIndent(focusedIdx, 1)}
            disabled={(block.items[focusedIdx]?.level || 0) >= 2}
            className="min-h-11 min-w-11 flex items-center justify-center p-1 rounded text-stone-300 hover:text-white disabled:opacity-20 cursor-pointer"
            title={t("Збільшити відступ (Tab)", "Indent (Tab)")}
          >
            <Indent className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Render list items with precise indentation levels */}
      <div className="space-y-1">
        {block.items.map((item, idx) => {
          const level = Math.max(0, Math.min(2, item.level || 0));
          const indentClass =
            level === 1 ? "pl-6" : level === 2 ? "pl-12" : "pl-0";

          return (
            <div
              key={item.id}
              className={`flex items-start gap-2 transition-all ${indentClass}`}
            >
              {/* Prefix Icon / Number / Bullet / Checkbox */}
              <div className="shrink-0 pt-0.5 select-none">
                {block.style === "todo" ? (
                  <button
                    type="button"
                    onClick={() => handleToggleChecked(idx)}
                    className="text-stone-400 hover:text-indigo-600 cursor-pointer block"
                  >
                    {item.checked ? (
                      <CheckSquare className="w-4 h-4 text-emerald-600" />
                    ) : (
                      <Square className="w-4 h-4 text-stone-300 hover:text-stone-400" />
                    )}
                  </button>
                ) : block.style === "numbered" ? (
                  <span className="text-xs font-semibold text-stone-500 font-mono inline-block min-w-5">
                    {getNumberPrefix(idx)}
                  </span>
                ) : block.style === "dash" ? (
                  <span className="text-stone-400 font-bold text-sm inline-block">
                    {level === 0 ? "—" : level === 1 ? "–" : "-"}
                  </span>
                ) : (
                  <span className="text-stone-400 font-bold text-sm leading-snug inline-block">
                    {level === 0 ? "•" : level === 1 ? "○" : "■"}
                  </span>
                )}
              </div>

              {/* Text Input with Enter & Tabulation support */}
              <input
                id={`list-input-${block.id}-${item.id}`}
                type="text"
                value={item.text}
                onFocus={() => setFocusedIdx(idx)}
                onBlur={() => setFocusedIdx(null)}
                onChange={(e) => handleItemTextChange(idx, e.target.value)}
                onKeyDown={(e) => handleKeyDown(e, idx)}
                placeholder={
                  block.style === "todo"
                    ? t("Завдання (Enter для наступного, Tab для відступу)...", "Task (Enter for next, Tab to indent)...")
                    : t("Пункт списку (Enter для наступного, Tab для відступу)...", "List item (Enter for next, Tab to indent)...")
                }
                
                className={`w-full bg-transparent text-xs sm:text-sm border-none outline-none focus-visible:ring-2 focus-visible:ring-indigo-500 placeholder-stone-300 ${
                  block.style === "todo" && item.checked
                    ? "line-through text-stone-400"
                    : "text-stone-800"
                }`}
              />
            </div>
          );
        })}
      </div>

      {/* Subtle "+ Додати пункт" button */}
      <button
        type="button"
        onClick={() => {
          const newItem: ListItem = {
            id: generateBlockId(),
            text: "",
            checked: false,
            level: 0,
          };
          onChange({ ...block, items: [...block.items, newItem] });
          setTimeout(() => {
            const nextInput = document.getElementById(
              `list-input-${block.id}-${newItem.id}`
            );
            nextInput?.focus();
          }, 15);
        }}
        className="text-[11px] text-stone-400 hover:text-stone-700 flex items-center gap-1 pt-0.5 cursor-pointer font-medium"
      >
        <Plus className="w-3 h-3" />
        <span>{block.style === "todo" ? t("Додати завдання", "Add task") : t("Додати пункт", "Add item")}</span>
      </button>
    </div>
  );
}
