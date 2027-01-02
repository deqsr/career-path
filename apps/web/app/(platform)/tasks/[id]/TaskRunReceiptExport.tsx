"use client";

import * as React from "react";
import { Button } from "@/components/ui/Button";
import { verifyRunnerInput, type InputIdentity, type RunnerInputReceipt } from "./runnerInputReceiptUtils";
import { selectRunReceipt, formatRunReceipt, shareableTaskId } from "./runReceiptExportUtils";

type SubmittedRun = RunnerInputReceipt & {
  status: string;
  exit_code?: number | null;
  executedCode: string;
};

export function TaskRunReceiptExport({ run, currentCode, taskId, locale, busy, sessionCurrent, editorStillCurrent }: {
  run: SubmittedRun;
  currentCode: string;
  taskId: string;
  locale: "uk" | "en";
  busy: boolean;
  sessionCurrent: () => boolean;
  editorStillCurrent: () => boolean;
}) {
  const t = (en: string, uk: string) => locale === "en" ? en : uk;
  const metadata = selectRunReceipt(run);
  const [checking, setChecking] = React.useState<SubmittedRun | null>(null);
  const [verified, setVerified] = React.useState<{ run: SubmittedRun; identity: InputIdentity } | null>(null);
  const [fingerprints, setFingerprints] = React.useState(true);
  const [includeTaskId, setIncludeTaskId] = React.useState(false);
  const [copyResult, setCopyResult] = React.useState<{ text: string; copied: boolean } | null>(null);
  const copySequence = React.useRef(0);
  const previewRef = React.useRef<HTMLTextAreaElement>(null);
  const currentMatches = currentCode === run.executedCode;
  const identity = verified?.run === run ? verified.identity : null;
  const preview = metadata && identity === "match" ? formatRunReceipt(metadata, currentMatches, {
    fingerprints, ...(includeTaskId ? { taskId } : {}),
  }, locale) : "";

  async function prepare() {
    if (busy || !sessionCurrent() || !metadata || checking === run) return;
    copySequence.current++;
    setCopyResult(null);
    setFingerprints(true);
    setIncludeTaskId(false);
    setChecking(run);
    setVerified(null);
    // The task runner submits empty stdin. Check its receipt against that
    // captured code, not whatever the learner edited after the run.
    const result = await verifyRunnerInput(run, run.executedCode, "");
    if (sessionCurrent()) {
      setVerified({ run, identity: result });
      setChecking(previous => previous === run ? null : previous);
    }
  }

  async function copy() {
    if (busy || !preview || !sessionCurrent() || !editorStillCurrent() || previewRef.current?.value !== preview) return;
    const sequence = ++copySequence.current;
    try {
      await navigator.clipboard.writeText(preview);
      if (sessionCurrent() && sequence === copySequence.current) setCopyResult({ text: preview, copied: true });
    } catch {
      if (!sessionCurrent() || sequence !== copySequence.current || previewRef.current?.value !== preview) return;
      previewRef.current.focus();
      previewRef.current.select();
      setCopyResult({ text: preview, copied: false });
    }
  }

  if (!sessionCurrent()) return null;
  return (
    <section className="min-w-0 rounded-md border border-border bg-surface-raised p-3 text-text-primary text-sm font-sans space-y-2 [overflow-wrap:anywhere]">
      <h3 className="font-semibold">{t("Verification handoff", "Квитанція для передачі")}</h3>
      <p className="text-xs leading-relaxed text-stone-600">
        {t("Prepare a local, metadata-only receipt for a mentor or collaborator. No source code, stdin, output, errors or credentials are included, and nothing is sent.",
          "Підготуйте локальну квитанцію лише з метаданими для наставника чи колеги. Код, stdin, вивід, помилки та облікові дані не включаються; нічого не надсилається.")}
      </p>
      {!metadata ? <p role="status" className="text-xs text-amber-900">
        {t("A confirmed runner response is required to prepare a handoff.", "Для підготовки квитанції потрібна підтверджена відповідь runner.")}
      </p> : !preview ? (
        <>
          <Button type="button" size="sm" variant="secondary" onClick={prepare} disabled={busy || checking === run} className="h-auto min-h-11 whitespace-normal py-2">
            {checking === run ? t("Checking submitted input…", "Перевіряємо надісланий ввід…") : t("Prepare receipt", "Підготувати квитанцію")}
          </Button>
          {identity && identity !== "match" && <p role="status" className="text-xs text-amber-900">
            {identity === "mismatch"
              ? t("The receipt does not match the captured submission. No handoff is available.", "Квитанція не відповідає зафіксованому надсиланню. Передача недоступна.")
              : t("Exact input verification is unavailable. No handoff is available.", "Точна перевірка вводу недоступна. Передача недоступна.")}
          </p>}
        </>
      ) : (
        <div className="space-y-3">
          {!currentMatches && <p role="status" className="rounded-md bg-amber-100 p-2 text-xs font-medium text-amber-900">
            {t("Your editor has changed. This handoff describes the earlier, verified submission.", "Код у редакторі змінено. Квитанція описує попереднє перевірене надсилання.")}
          </p>}
          <fieldset className="space-y-1 text-xs">
            <legend className="font-medium">{t("Include in handoff", "Включити у квитанцію")}</legend>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={fingerprints} onChange={e => setFingerprints(e.target.checked)} className="size-5 shrink-0 accent-primary" />
              {t("Exact submitted input fingerprints (SHA-256)", "Точні відбитки надісланого вводу (SHA-256)")}
            </label>
            {shareableTaskId(taskId) && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" checked={includeTaskId} onChange={e => setIncludeTaskId(e.target.checked)} className="size-5 shrink-0 accent-primary" />
              {t("Authored task identifier", "Ідентифікатор завдання")}
            </label>}
          </fieldset>
          <p className="text-xs text-stone-600">
            {t("Fingerprints identify an input and can correlate copies of it. Turn them off if you do not want to share them.", "Відбитки ідентифікують ввід та можуть пов’язувати його копії. Вимкніть їх, якщо не хочете ділитися ними.")}
          </p>
          <label className="block space-y-1">
            <span className="text-xs font-medium">{t("Receipt preview (local only)", "Перегляд квитанції (лише локально)")}</span>
            <textarea ref={previewRef} value={preview} readOnly rows={7} className="w-full min-w-0 resize-y rounded-lg border border-control-border bg-surface p-3 font-mono text-xs" />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Button type="button" size="sm" onClick={copy} disabled={busy} className="min-h-11 h-auto whitespace-normal">{t("Copy receipt", "Скопіювати квитанцію")}</Button>
            <Button type="button" size="sm" variant="ghost" onClick={() => { copySequence.current++; setVerified(null); setCopyResult(null); }}>
              {t("Close", "Закрити")}
            </Button>
            <span role="status" className="text-xs">{copyResult?.text === preview
              ? copyResult.copied ? t("Copied.", "Скопійовано.") : t("Clipboard unavailable. Select and copy manually.", "Буфер недоступний. Виділіть і скопіюйте вручну.")
              : ""}</span>
          </div>
        </div>
      )}
    </section>
  );
}
