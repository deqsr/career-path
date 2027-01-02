"use client";

import { useEffect, useRef, useState } from "react";
import { api, type PastedReviewEvaluation } from "@/lib/api";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { isSettingsOffline } from "./connection";

type Receipt = { epoch: number; data: PastedReviewEvaluation };
type Rubric = { id: string; description: string }[];
type RubricReceipt = {
  case_id: string; checks: { id: string; description: string; met: boolean }[];
  check_count: number; met_count: number; executed: boolean;
};
type ConfiguredReceipt = { model: string; result: RubricReceipt };

export function matchesAuthoredRubric(receipt: unknown, caseId: string, rubric: Rubric): boolean {
  if (!receipt || typeof receipt !== "object") return false;
  const row = receipt as Partial<RubricReceipt>;
  return row.case_id === caseId && row.executed === false && Array.isArray(row.checks) && rubric.length > 0 &&
    new Set(rubric.map(item => item.id)).size === rubric.length &&
    row.check_count === rubric.length && row.checks.length === rubric.length &&
    row.checks.every((check, index) => check !== null && typeof check === "object" &&
      check.id === rubric[index].id && check.description === rubric[index].description && typeof check.met === "boolean") &&
    row.met_count === row.checks.filter(check => check.met).length;
}

export function PastedModelReview({ caseId, english, offline, disabled, rubric, configuredReceipts }: {
  caseId: string; english: boolean; offline: boolean; disabled: boolean;
  rubric: Rubric; configuredReceipts: ConfiguredReceipt[];
}) {
  const t = (en: string, uk: string) => english ? en : uk;
  const epoch = useAuthStore(state => state.sessionEpoch);
  const [input, setInput] = useState<{ epoch: number; text: string } | null>(null);
  const [receipt, setReceipt] = useState<Receipt | null>(null);
  const [pending, setPending] = useState<number | null>(null);
  const [failed, setFailed] = useState<number | null>(null);
  const [comparison, setComparison] = useState<{ epoch: number; model: string } | null>(null);
  const sequence = useRef(0);
  const inFlight = useRef<number | null>(null);
  const active = useRef(false);
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  const text = input?.epoch === epoch ? input.text : "";
  const busy = pending === epoch;
  const result = receipt?.epoch === epoch && matchesAuthoredRubric(receipt.data, caseId, rubric) ? receipt.data : null;
  const edit = (value: string) => {
    sequence.current++;
    inFlight.current = null;
    setInput({ epoch, text: value.slice(0, 512) });
    setReceipt(null); setFailed(null); setPending(null); setComparison(null);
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
          data.rubric_locale !== "en" || typeof data.limitations !== "string" ||
          !matchesAuthoredRubric(data, caseId, rubric)) throw new Error("unexpected pasted benchmark receipt");
      setReceipt({ epoch, data });
    } catch {
      if (current()) setFailed(epoch);
    } finally {
      if (current()) { inFlight.current = null; setPending(null); }
    }
  };
  const currentChoices = configuredReceipts.filter(item => matchesAuthoredRubric(item.result, caseId, rubric));
  const choice = comparison?.epoch === epoch ? currentChoices.find(item => item.model === comparison.model) : undefined;
  const comparable = result && matchesAuthoredRubric(result, caseId, rubric);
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
      <section className="space-y-2 border-t border-stone-200 pt-3">
        <h6 className="font-semibold">{t("Compare the same authored checks", "Порівняй ті самі авторські критерії")}</h6>
        <p className="text-xs">{t("Only matching case and rubric receipts can be compared. The model behind the pasted answer is not verified. This is not a model ranking or speed comparison.", "Порівнюються лише результати з однаковим зразком і критеріями. Авторство вставленої відповіді не перевірено. Це не рейтинг моделей і не порівняння швидкості.")}</p>
        {!comparable || currentChoices.length === 0 ? <p className="text-xs">{t("Comparison unavailable: no matching confirmed configured-model receipt for this case and rubric.", "Порівняння недоступне: немає підтвердженого результату налаштованої моделі з цим самим зразком і критеріями.")}</p>
          : <><label className="block font-medium">{t("Configured-model sample to compare", "Зразок налаштованої моделі для порівняння")}
            <select value={choice?.model ?? ""} onChange={event => setComparison(event.target.value ? { epoch, model: event.target.value } : null)}
              className="mt-1 block min-h-11 w-full rounded-lg border border-stone-300 p-2 text-sm">
              <option value="">{t("Select a confirmed sample", "Обери підтверджений зразок")}</option>
              {currentChoices.map(item => <option key={item.model} value={item.model}>{item.model}</option>)}
            </select>
          </label>
          {choice && <div className="space-y-2" aria-label={t("Same-case rubric comparison", "Порівняння критеріїв одного зразка")}>
            {result.checks.map((check, index) => <div key={check.id} className="rounded-md border border-stone-200 p-2 text-xs">
              <p className="font-semibold">{check.description}</p>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <p>{t("Pasted response", "Вставлена відповідь")}: <strong>{check.met ? t("Met", "Є") : t("Missed", "Немає")}</strong></p>
                <p className="break-all">{t("Configured sample", "Налаштований зразок")} ({choice.model}): <strong>{choice.result.checks[index].met ? t("Met", "Є") : t("Missed", "Немає")}</strong></p>
              </div>
            </div>)}
          </div>}</>}
      </section>
      <p className="text-xs">{t("No code executed, no provider called, no learning credit. This does not establish model quality.", "Код не виконувався, провайдера не викликали, навчальний прогрес не змінено. Це не доводить якість моделі.")}</p>
    </div>}
  </section>;
}
