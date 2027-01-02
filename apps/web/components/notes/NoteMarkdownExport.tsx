"use client";

import { useTranslation } from "@/lib/i18n";

import { useEffect, useRef, useState } from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function NoteMarkdownExport({ title, body }: { title: string; body: string }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [receipt, setReceipt] = useState<{ status: "copied" | "manual" | "download"; markdown: string } | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  const copyButton = useRef<HTMLButtonElement>(null);
  const focusManual = useRef(false);
  const copyVersion = useRef(0);
  const heading = title.replace(/\s+/gu, " ").trim() || t("Без назви", "Untitled");
  // Use the live editor, not the last API response: preserve code fences and whitespace.
  const markdown = `# ${heading}\n\n${body}`;
  const status = receipt?.markdown === markdown ? receipt.status : "idle";
  useEffect(() => {
    if (status === "manual" && focusManual.current) { focusManual.current = false; field.current?.focus(); field.current?.select(); }
  }, [status, markdown]);

  async function copy() {
    const version = ++copyVersion.current;
    try {
      await navigator.clipboard.writeText(markdown);
      if (version === copyVersion.current) setReceipt({ status: "copied", markdown });
    } catch {
      if (version !== copyVersion.current) return;
      focusManual.current = document.activeElement === copyButton.current || document.activeElement === document.body;
      setReceipt({ status: "manual", markdown });
    }
  }

  function download() {
    const url = URL.createObjectURL(new Blob([markdown], { type: "text/markdown;charset=utf-8" }));
    const link = document.createElement("a");
    // Restrict only the filename, not the document. Prefix avoids reserved device names.
    const slug = [...heading.normalize("NFC").replace(/[^\p{L}\p{N}]+/gu, "-")]
      .slice(0, 64).join("").replace(/^-+|-+$/g, "");
    link.download = slug ? `note-${slug}.md` : "note.md";
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    copyVersion.current += 1;
    setReceipt({ status: "download", markdown });
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button ref={copyButton} type="button" size="sm" variant="secondary" className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={copy}>
          <Copy className="mr-1.5 size-3.5" aria-hidden /> {t("Копіювати Markdown", "Copy Markdown")}
        </Button>
        <Button type="button" size="sm" variant="ghost" className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={download}>
          <Download className="mr-1.5 size-3.5" aria-hidden /> {t("Завантажити .md", "Download .md")}
        </Button>
      </div>
      <p role="status" aria-atomic="true" className="text-xs text-stone-600">
        {status === "copied" ? t("Markdown скопійовано.", "Markdown copied.")
          : status === "download" ? t("Файл Markdown передано на завантаження.", "Markdown file sent to browser downloads.")
          : status === "manual" ? t("Браузер не дав доступу до буфера. Натисніть на текст нижче й скопіюйте його вручну.", "Clipboard access unavailable. Select the text below and copy manually.")
          : t("Лише заголовок і текст поточної нотатки, включно з незбереженими змінами.", "Only the current note heading and body, including unsaved edits.")}
      </p>
      {status === "manual" && (
        <textarea
          ref={field} readOnly value={markdown} rows={4} aria-label={t("Markdown для копіювання", "Markdown to copy")}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full rounded-md border border-stone-300 p-2 font-mono text-xs"
        />
      )}
    </div>
  );
}
