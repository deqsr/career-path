"use client";

import { useTranslation } from "@/lib/i18n";

import { useState } from "react";
import { Copy, Download } from "lucide-react";
import { Button } from "@/components/ui/Button";

export function NoteMarkdownExport({ title, body }: { title: string; body: string }) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [status, setStatus] = useState<"idle" | "copied" | "manual" | "download">("idle");
  const heading = title.replace(/\s+/gu, " ").trim() || t("Без назви", "Untitled");
  // Use the live editor, not the last API response: preserve code fences and whitespace.
  const markdown = `# ${heading}\n\n${body}`;

  async function copy() {
    try {
      await navigator.clipboard.writeText(markdown);
      setStatus("copied");
    } catch {
      setStatus("manual");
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
    setStatus("download");
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <Button type="button" size="sm" variant="secondary" onClick={copy}>
          <Copy className="mr-1.5 size-3.5" aria-hidden /> {t("Копіювати Markdown", "Copy Markdown")}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={download}>
          <Download className="mr-1.5 size-3.5" aria-hidden /> {t("Завантажити .md", "Download .md")}
        </Button>
      </div>
      <p role="status" className="text-xs text-stone-600">
        {status === "copied" ? t("Markdown скопійовано.", "Markdown copied.")
          : status === "download" ? t("Файл Markdown передано на завантаження.", "Markdown file sent to browser downloads.")
          : status === "manual" ? t("Браузер не дав доступу до буфера. Натисніть на текст нижче й скопіюйте його вручну.", "Clipboard access unavailable. Select the text below and copy manually.")
          : t("Лише заголовок і текст поточної нотатки, включно з незбереженими змінами.", "Only the current note heading and body, including unsaved edits.")}
      </p>
      {status === "manual" && (
        <textarea
          readOnly value={markdown} rows={4} aria-label={t("Markdown для копіювання", "Markdown to copy")}
          onFocus={(event) => event.currentTarget.select()}
          className="w-full rounded-md border border-stone-300 p-2 font-mono text-xs"
        />
      )}
    </div>
  );
}
