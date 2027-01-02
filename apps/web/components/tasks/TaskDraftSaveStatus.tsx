"use client";

import * as React from "react";
import { useTranslation } from "@/lib/i18n";
import { Button } from "@/components/ui/Button";

export function TaskDraftSaveStatus({ code, saved, ownerConfirmed, sessionCurrent, editorStillCurrent, onRetry }: {
  code: string;
  saved: boolean;
  ownerConfirmed: boolean;
  sessionCurrent: () => boolean;
  editorStillCurrent: () => boolean;
  onRetry: () => void;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const [copyReceipt, setCopyReceipt] = React.useState<{ code: string; copied: boolean } | null>(null);
  const fallback = React.useRef<HTMLTextAreaElement>(null);
  const focusedFallback = React.useRef<typeof copyReceipt>(null);
  const matchingCopy = copyReceipt?.code === code ? copyReceipt : null;

  React.useEffect(() => {
    if (!saved && matchingCopy?.copied === false && focusedFallback.current !== matchingCopy &&
        sessionCurrent() && editorStillCurrent()) {
      focusedFallback.current = matchingCopy;
      fallback.current?.focus();
      fallback.current?.select();
    }
  }, [saved, matchingCopy, sessionCurrent, editorStillCurrent]);

  const copy = async () => {
    if (!sessionCurrent() || !editorStillCurrent()) return;
    try {
      await navigator.clipboard.writeText(code);
      if (sessionCurrent() && editorStillCurrent()) setCopyReceipt({ code, copied: true });
    } catch {
      if (sessionCurrent() && editorStillCurrent()) setCopyReceipt({ code, copied: false });
    }
  };

  if (!sessionCurrent()) return null;
  return (
    <section className={`min-w-0 border-t border-border px-3 py-3 text-[13px] leading-relaxed ${saved ? "bg-surface-raised text-text-primary" : "bg-amber-50 text-amber-950"}`}>
      <p role="status" aria-atomic="true" className="font-semibold">
        {saved ? t("Локальну чернетку збережено в цьому браузері.", "Local draft saved in this browser.")
          : t("Локальне збереження не підтверджено.", "Local save not confirmed.")}
      </p>
      {saved ? <p className="mt-1 text-text-secondary">{t("Це не підтвердження збереження прогресу на сервері.", "This does not confirm server progress.")}</p> : (
        <div className="mt-1 space-y-2">
          <p>{ownerConfirmed
            ? t("Ваш поточний код залишився у відкритому редакторі. Спробуйте зберегти знову або скопіюйте його перед виходом.",
              "Your current code remains in this open editor. Retry the local save or copy it before leaving.")
            : t("Власника локальної чернетки не підтверджено. Код доступний у відкритому редакторі; скопіюйте його перед виходом.",
              "Draft ownership was not confirmed. Code is available in the open editor; copy it before leaving.")}</p>
          <div className="flex flex-wrap items-center gap-2">
            {ownerConfirmed && (
              <Button type="button" size="sm" variant="secondary" className="h-auto min-h-11 whitespace-normal py-2"
                onClick={() => { if (sessionCurrent() && editorStillCurrent()) onRetry(); }}>
                {t("Повторити локальне збереження", "Retry local save")}
              </Button>
            )}
            <Button type="button" size="sm" variant="secondary" className="h-auto min-h-11 whitespace-normal py-2"
              onClick={copy}>{t("Скопіювати поточний код", "Copy current code")}</Button>
            <span role="status">{matchingCopy?.copied === true ? t("Скопійовано.", "Copied.")
              : matchingCopy?.copied === false ? t("Буфер недоступний. Скопіюйте виділений код вручну.", "Clipboard unavailable. Copy the selected code manually.") : ""}</span>
          </div>
          {matchingCopy?.copied === false && (
            <label className="block">
              {t("Поточний код (лише локально)", "Current code (local only)")}
              <textarea ref={fallback} value={code} readOnly rows={5} className="mt-1 w-full resize-y rounded-lg border border-control-border bg-surface-raised p-2 font-mono text-text-primary" />
            </label>
          )}
          <p className="text-amber-950">{t("Копіювання включає ваш код. Перевірте його на приватні дані та секрети перед тим, як ділитися.", "Copying includes your code. Review it for private data and secrets before sharing.")}</p>
        </div>
      )}
    </section>
  );
}
