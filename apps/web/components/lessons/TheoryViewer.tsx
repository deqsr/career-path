"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { BookOpen, Check, Copy, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/Button";

interface TheoryViewerProps {
  title: string;
  content: string;
  codeExample?: string | null;
  stepNumber: number;
  isTheoryRead: boolean;
  onMarkTheoryRead: () => void;
}

function TheoryViewerComponent({
  title,
  content,
  codeExample,
  stepNumber,
  isTheoryRead,
  onMarkTheoryRead,
}: TheoryViewerProps) {
  const [copiedCode, setCopiedCode] = React.useState(false);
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
      { threshold: 0.7 }
    );

    if (endRef.current) {
      observer.observe(endRef.current);
    }

    return () => {
      observer.disconnect();
    };
  }, [isTheoryRead, onMarkTheoryRead, content]);

  const handleCopyCode = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCode(true);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  return (
    <div className="bg-white p-6 sm:p-8 rounded-2xl border border-stone-200 shadow-xs space-y-6">
      <div className="flex items-center justify-between pb-3 border-b border-stone-100">
        <div className="flex items-center gap-2">
          <BookOpen className="w-5 h-5 text-indigo-600" />
          <span className="text-xs font-bold uppercase tracking-wider text-indigo-600">
            Крок {stepNumber} • Теоретичний блок
          </span>
        </div>
        {isTheoryRead ? (
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full border border-emerald-200">
            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
            Теорію опрацьовано
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 text-xs text-stone-500 bg-stone-50 px-2.5 py-1 rounded-full border border-stone-200">
            Ознайомтеся з матеріалом
          </span>
        )}
      </div>

      <h2 className="text-xl sm:text-2xl font-bold text-stone-900 tracking-tight">
        {title}
      </h2>

      {/* Markdown Body */}
      <div className="prose prose-stone max-w-none text-stone-700 leading-relaxed text-sm sm:text-base prose-headings:text-stone-900 prose-headings:font-bold prose-code:text-indigo-600 prose-code:bg-indigo-50/60 prose-code:px-1.5 prose-code:py-0.5 prose-code:rounded prose-code:before:content-none prose-code:after:content-none prose-pre:bg-stone-900 prose-pre:text-stone-100 prose-pre:rounded-xl">
        <ReactMarkdown remarkPlugins={[remarkGfm]}>{content}</ReactMarkdown>
      </div>

      {/* Code Example if separate */}
      {codeExample && (
        <div className="space-y-2 pt-2">
          <div className="flex items-center justify-between text-xs font-medium text-stone-500">
            <span>Зразок коду для вивчення</span>
            <button
              onClick={() => handleCopyCode(codeExample)}
              className="inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-700 transition-colors"
            >
              {copiedCode ? (
                <>
                  <Check className="w-3.5 h-3.5 text-emerald-600" />
                  <span className="text-emerald-600">Скопійовано!</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Копіювати код</span>
                </>
              )}
            </button>
          </div>
          <pre className="p-4 bg-stone-900 text-stone-100 rounded-xl text-xs sm:text-sm font-mono overflow-x-auto leading-relaxed border border-stone-800">
            <code>{codeExample.trim()}</code>
          </pre>
        </div>
      )}

      {/* Reading confirmation marker */}
      <div
        ref={endRef}
        className="pt-4 border-t border-stone-100 flex items-center justify-between flex-wrap gap-3"
      >
        <div className="text-xs text-stone-500">
          {isTheoryRead
            ? "✓ Ви ознайомилися з матеріалом цього кроку."
            : "Прокрутіть блок до кінця або натисніть кнопку для підтвердження:"}
        </div>
        {!isTheoryRead ? (
          <Button
            size="sm"
            variant="secondary"
            onClick={onMarkTheoryRead}
            className="text-xs"
          >
            <Check className="w-3.5 h-3.5 mr-1 text-emerald-600" />
            Підтвердити ознайомлення з теорією
          </Button>
        ) : (
          <div className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700 bg-emerald-50 px-3 py-1.5 rounded-lg border border-emerald-200">
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
            Матеріал засвоєно
          </div>
        )}
      </div>
    </div>
  );
}

export const TheoryViewer = React.memo(TheoryViewerComponent, (prev, next) => {
  return (
    prev.title === next.title &&
    prev.content === next.content &&
    prev.codeExample === next.codeExample &&
    prev.stepNumber === next.stepNumber &&
    prev.isTheoryRead === next.isTheoryRead
  );
});
