"use client";

import { useTranslation } from "@/lib/i18n";

import * as React from "react";
import { MarkdownView } from "@/components/ui/MarkdownView";
import { BookOpen, Check, Copy, CheckCircle2, Terminal } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface TheoryViewerProps {
  title: string;
  contentLocale: "uk" | "en";
  content: string;
  codeExample?: string | null;
  stepNumber: number;
  isTheoryRead: boolean;
  onMarkTheoryRead: () => void;
}

function TheoryViewerComponent({
  title,
  contentLocale,
  content,
  codeExample,
  stepNumber,
  isTheoryRead,
  onMarkTheoryRead,
}: TheoryViewerProps) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const [copyResult, setCopyResult] = React.useState<{ text: string; kind: "copied" | "failed" } | null>(null);
  const codeRef = React.useRef<HTMLPreElement>(null);
  const copyVersion = React.useRef(0);
  const copiedCode = copyResult && copyResult.text === codeExample && copyResult.kind === "copied";
  const endRef = React.useRef<HTMLDivElement | null>(null);

  // Automatically mark theory read when user scrolls to the bottom
  React.useEffect(() => {
    if (isTheoryRead) return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting) {
          onMarkTheoryRead();
        }
      },
      { threshold: 0.1 }
    );

    if (endRef.current) {
      observer.observe(endRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, [isTheoryRead, onMarkTheoryRead, content]);

  const handleCopyCode = async (text: string) => {
    const version = ++copyVersion.current;
    const trigger = document.activeElement;
    setCopyResult(null);
    try {
      await navigator.clipboard.writeText(text);
      if (version === copyVersion.current) setCopyResult({ text, kind: "copied" });
    } catch {
      const code = codeRef.current;
      if (version !== copyVersion.current || !code || code.textContent !== text.trim()) return;
      if (document.activeElement === trigger || document.activeElement === document.body) {
        code.focus();
        const range = document.createRange();
        range.selectNodeContents(code);
        const selection = window.getSelection();
        selection?.removeAllRanges();
        selection?.addRange(range);
      }
      setCopyResult({ text, kind: "failed" });
    }
  };

  return (
    <div id="theory-viewer-block" tabIndex={-1} role="region" aria-label={tr("Теоретичний блок", "Theory")} className="scroll-mt-24 min-w-0 focus-visible:ring-2 focus-visible:ring-indigo-500 bg-white p-3 sm:p-8 rounded-2xl border border-stone-200 shadow-xs space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            {tr(`Крок ${stepNumber} • Теоретичний блок`, `Step ${stepNumber} • Theory`)}
          </span>
        </div>
        {isTheoryRead ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            {tr("Теорію опрацьовано", "Theory reviewed")}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-stone-500 bg-stone-50 px-2.5 py-1 rounded-full border border-stone-200">
            {tr("Ознайомтеся з матеріалом", "Read the material")}
          </span>
        )}
      </div>

      <h2 id="lesson-theory-title" lang={contentLocale} className="[overflow-wrap:anywhere] text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
        {title}
      </h2>

      {/* Markdown Body */}
      <div tabIndex={0} role="region" aria-label={tr("Матеріал уроку", "Lesson material")} className="min-w-0 max-w-full overflow-x-auto [overflow-wrap:anywhere] focus-visible:ring-2 focus-visible:ring-indigo-500"><div lang={contentLocale}><MarkdownView content={content} /></div></div>

      {/* Code Example if separate */}
      {codeExample && (
        <div className="space-y-2 pt-2">
          <div className="rounded-xl border border-stone-800 bg-stone-950 overflow-hidden shadow-md">
            <div className="px-3 py-2 bg-stone-900 border-b border-stone-800 flex flex-wrap items-center justify-between gap-2 text-xs text-stone-400">
              <div className="flex items-center gap-2">
                <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></span>
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></span>
                <div className="flex items-center gap-1.5 ml-1.5">
                  <Terminal className="w-3.5 h-3.5 text-stone-400" />
                  <span className="font-mono text-[11px] text-stone-300 font-semibold uppercase tracking-wider">
                    {tr("Зразок коду для вивчення", "Code example")}
                  </span>
                </div>
              </div>
              <button
                onClick={() => void handleCopyCode(codeExample)}
                type="button"
                className="inline-flex min-h-11 items-center gap-1.5 text-xs text-stone-400 hover:text-stone-200 transition-colors px-2 py-0.5 rounded hover:bg-stone-800 focus-visible:ring-2 focus-visible:ring-indigo-300"
                title={tr("Скопіювати код", "Copy code")}
              >
                {copiedCode ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span className="text-emerald-400 font-medium">{tr("Скопійовано!", "Copied!")}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>{tr("Копіювати код", "Copy code")}</span>
                  </>
                )}
              </button>
            </div>
            <pre ref={codeRef} tabIndex={0} aria-label={tr("Зразок коду", "Code example")} className="max-w-full focus-visible:ring-2 focus-visible:ring-indigo-500 p-4 bg-stone-950 text-stone-100 font-mono text-xs sm:text-sm overflow-x-auto leading-relaxed">
              <code>{codeExample.trim()}</code>
            </pre>
          </div>
          <p role="status" aria-atomic="true" className="text-xs text-stone-600">{copyResult && copyResult.text === codeExample && copyResult.kind === "failed" ? tr("Буфер обміну недоступний. Виділіть код і скопіюйте вручну.", "Clipboard unavailable. Select and copy the code manually.") : copiedCode ? tr("Код скопійовано.", "Code copied.") : ""}</p>
        </div>
      )}

      {/* Reading confirmation marker */}
      <div
        ref={endRef}
        className="pt-4 border-t border-stone-100 flex items-center justify-between flex-wrap gap-3"
      >
        <div className="text-xs text-stone-500">
          {isTheoryRead
            ? tr("✓ Ви ознайомилися з матеріалом цього кроку.", "✓ You reviewed the material for this step.")
            : tr("Прокрутіть блок до кінця або натисніть кнопку для підтвердження:", "Scroll to the end or use the button to confirm:")}
        </div>
        {!isTheoryRead ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={onMarkTheoryRead}
            className="h-auto min-h-11 max-w-full whitespace-normal py-2 text-xs"
          >
            <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
            {tr("Підтвердити ознайомлення з теорією", "Confirm theory reviewed")}
          </Button>
        ) : (
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            {tr("Матеріал опрацьовано", "Material reviewed")}
          </div>
        )}
      </div>
    </div>
  );
}

export const TheoryViewer = React.memo(TheoryViewerComponent, (prev, next) => {
  return (
    prev.contentLocale === next.contentLocale &&
    prev.title === next.title &&
    prev.content === next.content &&
    prev.codeExample === next.codeExample &&
    prev.stepNumber === next.stepNumber &&
    prev.isTheoryRead === next.isTheoryRead
  );
});
