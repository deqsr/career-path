"use client";

import * as React from "react";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";
import { compareTaskCode, describeCodeLine, type CodeDiff } from "./computeTaskCodeDiff";

export function TaskCodeDiff({ starter, code, sessionCurrent }: {
  starter: string;
  code: string;
  sessionCurrent: () => boolean;
}) {
  const { locale } = useTranslation();
  const tr = (uk: string, en: string) => locale === "en" ? en : uk;
  const contentId = React.useId();
  const [open, setOpen] = React.useState(false);
  const [receipt, setReceipt] = React.useState<{ diff: CodeDiff; copied: boolean } | null>(null);
  const copySequence = React.useRef(0);
  const [snapshot, setSnapshot] = React.useState<{ starter: string; code: string } | null>(null);
  const pending = open && (snapshot?.starter !== starter || snapshot?.code !== code);
  React.useEffect(() => {
    if (!pending) return;
    const timer = window.setTimeout(() => setSnapshot({ starter, code }), 180);
    return () => window.clearTimeout(timer);
  }, [pending, starter, code]);
  const diff = React.useMemo(
    () => open && snapshot && !pending ? compareTaskCode(snapshot.starter, snapshot.code) : null,
    [open, snapshot, pending],
  );

  function toggle() {
    if (!sessionCurrent()) return;
    copySequence.current++;
    setReceipt(null);
    setSnapshot(open ? null : { starter, code });
    setOpen(!open);
  }

  async function copyChanges() {
    if (!diff || diff.kind !== "changed" || !sessionCurrent()) return;
    const sequence = ++copySequence.current;
    const text = diff.lines.map(line => {
      const { text, ending } = describeCodeLine(line.value);
      return `${line.kind === "added" ? "+" : "-"} ${line.line} [${ending}] ${text}`;
    }).join("\n");
    try {
      await navigator.clipboard.writeText(text);
      if (sessionCurrent() && sequence === copySequence.current) setReceipt({ diff, copied: true });
    } catch {
      if (sessionCurrent() && sequence === copySequence.current) setReceipt({ diff, copied: false });
    }
  }

  if (!sessionCurrent()) return null;

  return (
    <section className="min-w-0 border-t border-border bg-surface-raised px-4 py-3 text-sm text-text-primary">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Button
          type="button" size="sm" variant="ghost" aria-expanded={open} aria-controls={contentId}
          onClick={toggle}
          className="min-h-11 h-auto max-w-full whitespace-normal px-2 text-primary hover:bg-surface-alt"
        >
          {open ? "▾" : "▸"}{" "}
          {tr("Порівняти зі стартовим кодом", "Compare with starter code")}
        </Button>
        {diff?.kind === "changed" && (
          <span className="flex flex-wrap gap-3 font-mono text-xs">
            <span className="text-emerald-800">+{diff.added} {tr("додано", "added")}</span>
            <span className="text-rose-800">−{diff.removed} {tr("видалено", "removed")}</span>
          </span>
        )}
      </div>
      <div id={contentId} hidden={!open} className="space-y-3 pt-2">
        <p className="text-xs leading-relaxed text-text-secondary">
          {tr(
            "Перевірте власні зміни або код, запропонований ШІ, перед запуском. Порівняння локальне: не запускає код, нічого не надсилає та не підтверджує правильність рішення.",
            "Review your edits or AI-suggested code before running it. This comparison is local: it does not execute code, send anything, or verify correctness.",
          )}
        </p>
        {pending && <p role="status" className="text-xs text-text-secondary">{tr("Оновлюємо порівняння…", "Updating comparison…")}</p>}
        {diff?.kind === "same" && (
          <p role="status" className="text-xs text-text-secondary">{tr("Змін відносно стартового коду немає.", "No changes from the starter code.")}</p>
        )}
        {diff?.kind === "too-large" && (
          <p role="status" className="text-xs text-amber-900">{tr("Код завеликий для швидкого порівняння в редакторі. Результат не обчислено.", "The code is too large for a quick in-editor comparison. No result was calculated.")}</p>
        )}
        {diff?.kind === "changed" && (
          <div className="space-y-2">
            <p className="text-xs text-text-secondary">
              {tr("«−» — рядок стартового коду, «+» — рядок поточного коду. LF/CRLF — перенесення рядка, EOF — без нього.", "− uses starter line numbers; + uses current line numbers. LF/CRLF mark a line break, EOF means no final line break.")}
            </p>
            {diff.added + diff.removed > diff.lines.length && (
              <p role="status" className="text-xs text-amber-900">
                {tr(`Показано перші ${diff.lines.length} з ${diff.added + diff.removed} змінених рядків.`, `Showing the first ${diff.lines.length} of ${diff.added + diff.removed} changed lines.`)}
              </p>
            )}
            <div tabIndex={0} role="region" aria-label={tr("Змінені рядки", "Changed lines")}
              className="max-h-72 max-w-full overflow-auto rounded-md border border-border-strong focus-visible:ring-2 focus-visible:ring-primary-focus text-xs font-mono">
              {diff.lines.map((line, index) => {
                const { text, ending } = describeCodeLine(line.value);
                const added = line.kind === "added";
                return (
                  <div key={index} className={`flex min-w-fit items-baseline gap-2 px-2 py-1 ${added ? "bg-emerald-50 text-emerald-950" : "bg-rose-50 text-rose-950"}`}>
                    <span className="shrink-0 text-right tabular-nums" style={{ minWidth: "4ch" }}>
                      {added ? "+" : "−"}{line.line}
                    </span>
                    <code className="whitespace-pre">{text || "\u00a0"}</code>
                    <span className="shrink-0 text-[10px] text-text-muted">[{ending}]</span>
                  </div>
                );
              })}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" size="sm" variant="secondary" onClick={copyChanges} className="min-h-11 h-auto">
                {tr("Скопіювати показані зміни", "Copy shown changes")}
              </Button>
              <span role="status" className="text-xs">{receipt?.diff === diff ? (
                receipt.copied ? tr("Скопійовано.", "Copied.") : tr("Буфер недоступний. Виділіть рядки вручну.", "Clipboard unavailable. Select the lines manually.")
              ) : ""}</span>
            </div>
            <p className="text-xs text-text-muted">
              {tr("Перед тим як ділитися змінами, перевірте їх на секрети та приватні дані.", "Before sharing any changes, check for secrets and private data.")}
            </p>
          </div>
        )}
      </div>
    </section>
  );
}
