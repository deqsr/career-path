"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { api, type AuthoredTaskBrief, type AuthoredTaskContract } from "@/lib/api";
import { useTranslation } from "@/lib/i18n";
import { isTaskOffline } from "./connection";
import { taskContextKey, verifyAuthoredTaskBrief } from "./authoredTaskBrief";

export function TaskAIBrief({ authored, offline, sessionCurrent }: {
  authored: AuthoredTaskContract; offline: boolean; sessionCurrent: () => boolean;
}) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const context = taskContextKey(authored);
  const [receipt, setReceipt] = useState<{ context: string; brief: AuthoredTaskBrief } | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [copyStatus, setCopyStatus] = useState<"idle" | "copied" | "manual">("idle");
  const scopeRef = useRef<object | null>(null);
  const requestRef = useRef<object | null>(null);
  const copyRef = useRef<object | null>(null);
  const field = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    scopeRef.current = {};
    requestRef.current = null;
    copyRef.current = null;
    setReceipt(null); setLoading(false); setFailed(false); setCopyStatus("idle");
    return () => { scopeRef.current = null; requestRef.current = null; copyRef.current = null; };
  }, [context, offline, sessionCurrent]);
  const visible = !offline && receipt?.context === context ? receipt.brief : null;

  const load = async () => {
    if (offline || isTaskOffline() || !sessionCurrent() || !scopeRef.current || requestRef.current) return;
    const scope = scopeRef.current;
    const request = {};
    requestRef.current = request;
    const current = () => scopeRef.current === scope && requestRef.current === request && sessionCurrent() && !isTaskOffline();
    setReceipt(null); setLoading(true); setFailed(false); setCopyStatus("idle");
    copyRef.current = null;
    try {
      const next = await api.getTaskAIBrief(authored.task_id);
      if (!current()) return;
      const verified = await verifyAuthoredTaskBrief(next, context);
      if (!current()) return;
      if (!verified) throw new Error("Authored task brief not confirmed");
      setReceipt({ context, brief: verified });
    } catch {
      if (current()) setFailed(true);
    } finally {
      if (scopeRef.current === scope && requestRef.current === request) {
        requestRef.current = null;
        setLoading(false);
      }
    }
  };

  const copy = async () => {
    if (!visible || offline || isTaskOffline() || !sessionCurrent() || !scopeRef.current || copyRef.current) return;
    const scope = scopeRef.current;
    const request = {};
    copyRef.current = request;
    const current = () => scopeRef.current === scope && copyRef.current === request && sessionCurrent() && !isTaskOffline();
    try {
      await navigator.clipboard.writeText(visible.copy_prompt);
      if (current()) setCopyStatus("copied");
    } catch {
      if (current()) {
        setCopyStatus("manual");
        field.current?.focus();
        field.current?.select();
      }
    } finally { if (copyRef.current === request) copyRef.current = null; }
  };

  return <section className="min-w-0 space-y-2 border-t border-border pt-4">
    <h3 className="text-base font-semibold text-text-primary">{t("Підготувати завдання для AI", "Prepare task for an AI agent")}</h3>
    <p className="text-[13px] leading-relaxed text-text-secondary">{t("Отримайте лише авторську умову, критерії та стартовий код. Ваші чернетки, приховані відповіді й тести не включаються. Нічого не надсилається AI; результат моделі потрібно перевірити самостійно.", "Load only the authored task statement, criteria and starter code. Your drafts, hidden solutions and tests are excluded. Nothing is sent to AI; independently review and verify any model output.")}</p>
    <button type="button" disabled={offline || loading} onClick={() => void load()} className="min-h-11 rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm font-semibold text-primary hover:bg-surface-alt disabled:opacity-50">
      {loading ? t("Завантаження…", "Loading…") : visible ? t("Оновити джерело", "Refresh source") : t("Переглянути AI-бриф", "Preview AI brief")}
    </button>
    {offline && <p role="status" className="text-xs text-amber-900">{t("Немає з’єднання. Після відновлення завантажте бриф вручну.", "Offline. Load the brief manually when connected.")}</p>}
    {failed && <p role="alert" className="text-xs text-rose-800">{t("Бриф не підтверджено. Оновіть стан завдання й повторіть запит; текст не буде скопійовано.", "Brief not confirmed. Refresh task status and retry; no text will be copied.")}</p>}
    {visible && <div className="space-y-2">
      <p className="text-[13px] leading-relaxed text-text-secondary">{t("Канонічне джерело: українська (uk). SHA-256 контракту:", "Canonical source: Ukrainian (uk). Contract SHA-256:")} <code className="[overflow-wrap:anywhere]">{visible.source_digest}</code></p>
      <textarea ref={field} readOnly value={visible.copy_prompt} rows={9}
        aria-label={t("Точний текст AI-брифу", "Exact AI brief text")} className="w-full rounded-lg border border-control-border bg-surface p-3 font-mono text-xs" />
      <button type="button" onClick={() => void copy()} className="min-h-11 rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm font-semibold text-indigo-900">{t("Копіювати точний текст", "Copy exact text")}</button>
      {copyStatus !== "idle" && <p role="status" className="text-[13px] leading-relaxed text-text-secondary">{copyStatus === "copied" ? t("Текст скопійовано. Надсилання AI не виконувалося.", "Text copied. No AI request was made.") : t("Буфер недоступний. Скопіюйте виділений текст вручну.", "Clipboard unavailable. Copy the selected text manually.")}</p>}
      <p className="text-[13px] text-text-muted">{t("Цей бриф не є відповіддю, перевіркою або доказом засвоєння.", "This brief is not an answer, verification or mastery evidence.")}</p>
    </div>}
  </section>;
}
