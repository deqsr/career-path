"use client";

import * as React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Copy, Check, Terminal, ExternalLink } from "lucide-react";

interface MarkdownViewProps {
  content: string;
  className?: string;
}

function CodeBlock({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const [copied, setCopied] = React.useState(false);
  const codeString = String(children || "").replace(/\n$/, "");
  const match = /language-(\w+)/.exec(className || "");
  const language = match ? match[1] : "";

  // Inline code (e.g. `print()`)
  const isInline = !className && !codeString.includes("\n");

  if (isInline) {
    return (
      <code className="bg-stone-100 text-indigo-700 font-mono text-[13px] px-1.5 py-0.5 rounded border border-stone-200/80 font-medium">
        {children}
      </code>
    );
  }

  const handleCopy = () => {
    navigator.clipboard.writeText(codeString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-4 rounded-xl border border-stone-800 bg-stone-950 overflow-hidden shadow-md">
      {/* Code Header bar */}
      <div className="px-4 py-2 bg-stone-900 border-b border-stone-800 flex items-center justify-between text-xs text-stone-400">
        <div className="flex items-center gap-2">
          <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80"></span>
          <span className="w-2.5 h-2.5 rounded-full bg-amber-500/80"></span>
          <span className="w-2.5 h-2.5 rounded-full bg-emerald-500/80"></span>
          <div className="flex items-center gap-1.5 ml-1.5">
            <Terminal className="w-3.5 h-3.5 text-stone-400" />
            <span className="font-mono text-[11px] text-stone-300 font-semibold uppercase tracking-wider">
              {language ? language : "код"}
            </span>
          </div>
        </div>

        <button
          onClick={handleCopy}
          type="button"
          className="inline-flex items-center gap-1.5 text-xs text-stone-400 hover:text-stone-200 transition-colors px-2 py-0.5 rounded hover:bg-stone-800"
          title="Скопіювати фрагмент коду"
        >
          {copied ? (
            <>
              <Check className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400 font-medium">Скопійовано!</span>
            </>
          ) : (
            <>
              <Copy className="w-3.5 h-3.5" />
              <span>Копіювати код</span>
            </>
          )}
        </button>
      </div>

      {/* Code Body */}
      <pre className="p-4 overflow-x-auto text-xs sm:text-sm font-mono text-stone-100 leading-relaxed bg-stone-950">
        <code>{codeString}</code>
      </pre>
    </div>
  );
}

function MarkdownViewComponent({ content, className = "" }: MarkdownViewProps) {
  if (!content) return null;

  return (
    <div className={`space-y-3 leading-relaxed text-stone-700 text-sm sm:text-base ${className}`}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          // Code elements (inline and fenced blocks)
          code({ className, children, ...props }) {
            return (
              <CodeBlock className={className}>
                {children}
              </CodeBlock>
            );
          },
          // Pre element wrapper: pass-through to avoid double nesting
          pre({ children }) {
            return <>{children}</>;
          },
          // Headings with prominent hierarchy
          h1({ children }) {
            return (
              <h1 className="text-xl sm:text-2xl font-bold text-stone-900 mt-6 mb-3 tracking-tight">
                {children}
              </h1>
            );
          },
          h2({ children }) {
            return (
              <h2 className="text-lg sm:text-xl font-bold text-stone-900 mt-5 mb-2.5 tracking-tight border-b border-stone-100 pb-1.5">
                {children}
              </h2>
            );
          },
          h3({ children }) {
            return (
              <h3 className="text-base sm:text-lg font-bold text-stone-900 mt-4 mb-2 tracking-tight">
                {children}
              </h3>
            );
          },
          h4({ children }) {
            return (
              <h4 className="text-sm sm:text-base font-semibold text-stone-800 mt-3 mb-1.5">
                {children}
              </h4>
            );
          },
          // Paragraphs
          p({ children }) {
            return (
              <p className="my-2.5 text-stone-700 leading-relaxed font-normal">
                {children}
              </p>
            );
          },
          // Lists
          ul({ children }) {
            return (
              <ul className="list-disc pl-5 my-2.5 space-y-1 text-stone-700">
                {children}
              </ul>
            );
          },
          ol({ children }) {
            return (
              <ol className="list-decimal pl-5 my-2.5 space-y-1 text-stone-700">
                {children}
              </ol>
            );
          },
          li({ children }) {
            return <li className="leading-relaxed pl-1">{children}</li>;
          },
          // Quotes / Notes
          blockquote({ children }) {
            return (
              <blockquote className="border-l-4 border-indigo-500 pl-4 py-2 my-3 bg-indigo-50/60 rounded-r-xl text-stone-800 italic">
                {children}
              </blockquote>
            );
          },
          // Strong
          strong({ children }) {
            return <strong className="font-bold text-stone-900">{children}</strong>;
          },
          // Tables
          table({ children }) {
            return (
              <div className="overflow-x-auto my-4 rounded-xl border border-stone-200">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  {children}
                </table>
              </div>
            );
          },
          thead({ children }) {
            return <thead className="bg-stone-50 border-b border-stone-200 font-semibold text-stone-800">{children}</thead>;
          },
          tbody({ children }) {
            return <tbody className="divide-y divide-stone-100">{children}</tbody>;
          },
          tr({ children }) {
            return <tr className="hover:bg-stone-50/50 transition-colors">{children}</tr>;
          },
          th({ children }) {
            return <th className="p-3 font-semibold text-stone-800">{children}</th>;
          },
          td({ children }) {
            return <td className="p-3 text-stone-700">{children}</td>;
          },
          // Links
          a({ href, children }) {
            return (
              <a
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="text-indigo-600 hover:text-indigo-800 underline font-medium inline-flex items-center gap-0.5"
              >
                <span>{children}</span>
                <ExternalLink className="w-3 h-3 ml-0.5 inline opacity-70" />
              </a>
            );
          },
          // Horizontal rule
          hr() {
            return <hr className="my-5 border-stone-200" />;
          },
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

export const MarkdownView = React.memo(MarkdownViewComponent);
