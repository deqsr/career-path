"use client";

import { useEffect, useRef, useState } from "react";
import { api, type PastedReviewEvaluation } from "@/lib/api";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { isSettingsOffline } from "./connection";

type Receipt = { epoch: number; data: PastedReviewEvaluation };

export function PastedModelReview({ caseId, english, offline, disabled }: {
  caseId: string; english: boolean; offline: boolean; disabled: boolean;
}) {
  const t = (en: string, uk: string) => english ? en : uk;
  const epoch = useAuthStore(state => state.sessionEpoch);
  const [input, setInput] = useState<{ epoch: number; text: string } | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const sequence = useRef(0);
  const inFlight = useRef<number | null>(null);
  const active = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const text = input?.epoch === epoch ? input.text : "";
  const busy = pending === epoch;
  const result = receipt?.epoch === epoch ? receipt.data : null;
  const edit = (value: string) => {
    sequence.current++;
    inFlight.current = null;
    setInput({ epoch, text: value.slice(0, 512) });
    setReceipt(null); setFailed(null); setPending(null);
  };
  const evaluate = async () => {
    if (disabled || offline || isSettingsOffline() || inFlight.current === epoch ||
        !isCurrentAuthSession(epoch) || !text.trim() || text.length > 512) return;
    const token = ++sequence.current;
    inFlight.current = epoch;
    setReceipt(null); setFailed(null); setPending(epoch);
    const current = () => active.current && sequence.current === token && isCurrentAuthSession(epoch);
    try {
      const data = await api.evaluatePastedReview(caseId, text, english ? "en" : "uk");
      if (!current()) return;
      if (data.case_id !== caseId || data.evaluation_kind !== "deterministic_pasted_response" ||
          data.executed !== false || data.provider_called !== false || data.learning_credit !== false ||
          data.rubric_locale !== "en") throw new Error("unexpected pasted benchmark receipt");
      setReceipt({ epoch, data });
    } catch {
      if (current()) setFailed(epoch);
    } finally {
      if (current()) { inFlight.current = null; setPending(null); }
    }
  };
  const keys = caseId === "shared-default-list-v1"
    ? "line, first, second, expected, shared_default" : "line, input, expected, actual, operator";
  return <section className="min-w-0 space-y-3 rounded-lg border border-indigo-200 bg-indigo-50 p-3 text-sm [overflow-wrap:anywhere]">
    <h5 className="font-semibold text-indigo-950">{t("Evaluate an answer from any model", "Оціни відповідь будь-якої моделі")}</h5>
    <p>{t("Paste only JSON for the selected synthetic case. This evaluates the same fixed checks without a model connection or key.", "Встав лише JSON для обраного синтетичного зразка. Перевірка використовує ті самі фіксовані критерії без підключення моделі або ключа.")}</p>
    <p className="text-xs font-medium text-amber-900">{t("Do not paste secrets, personal data, real code or private conversation text. Clicking Evaluate sends this JSON to Career Path, not a model provider. Nothing is automatically saved.", "Не вставляй секрети, персональні дані, реальний код або приватне листування. Натискання «Оцінити» передає цей JSON Career Path, не провайдеру AI. Нічого не зберігається автоматично.")}</p>
    <label className="block font-medium">{t("Structured response (JSON)", "Структурована відповідь (JSON)")}
      <span className="mt-1 block text-xs font-normal">{t("Expected field names:", "Очікувані поля:")} <code>{keys}</code></span>
      <textarea dir="ltr" rows={4} value={text} maxLength={512} onChange={event => edit(event.target.value)}
        className="mt-1 block w-full min-w-0 rounded-lg border border-stone-300 bg-white p-2 font-mono text-xs focus-visible:ring-2 focus-visible:ring-indigo-500" />
    </label>
    <p className="text-xs text-stone-600">{text.length}/512</p>
    <div className="flex flex-wrap gap-2">
      <button type="button" onClick={() => void evaluate()} disabled={disabled || offline || busy || !text.trim()}
        className="min-h-11 rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white focus-visible:ring-2 focus-visible:ring-indigo-500 disabled:opacity-50">
        {busy ? t("Evaluating…", "Оцінюємо…") : t("Evaluate pasted JSON", "Оцінити вставлений JSON")}
      </button>
      <button type="button" onClick={() => edit("")} disabled={!text}
        className="min-h-11 rounded-lg border border-indigo-300 bg-white px-3 py-2 font-semibold text-indigo-800 disabled:opacity-50">{t("Clear", "Очистити")}</button>
    </div>
    {offline && <p role="status" className="text-amber-900">{t("Offline. Retry manually after reconnecting.", "Немає зв’язку. Повтори вручну після відновлення.")}</p>}
    {failed === epoch && <p role="alert" className="text-rose-900">{t("No evaluation confirmed. Check the case, valid JSON and connection, then retry manually.", "Оцінку не підтверджено. Перевір зразок, коректність JSON та зв’язок, потім повтори вручну.")}</p>}
    {result && <div role="status" className="space-y-2 rounded-lg bg-white p-3">
      <p className="text-lg font-bold">{result.met_count}/{result.check_count} {t("authored checks met", "авторських критеріїв виконано")}</p>
      <p className="text-xs">{t("Deterministic checks, not an AI judgment. The authored rubric is in English.", "Детерміновані перевірки, не судження AI. Авторські критерії англійською.")}</p>
      <ul className="space-y-1">{result.checks.map(check => <li key={check.id} className={check.met ? "text-emerald-800" : "text-amber-900"}>
        <strong>{check.met ? t("Met", "Є") : t("Missed", "Немає")}:</strong> {check.description}</li>)}</ul>
      <p className="text-xs">{result.limitations}</p>
      <p className="text-xs">{t("No code executed, no provider called, no learning credit. This does not establish model quality.", "Код не виконувався, провайдера не викликали, навчальний прогрес не змінено. Це не доводить якість моделі.")}</p>
    </div>}
  </section>;
}
