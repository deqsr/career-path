"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { classifyModelFailure, modelFailureMessage, type ModelFailure } from "./modelTestFailure";

type BenchmarkCase = Awaited<ReturnType<typeof api.getModelReviewBenchmark>>;
type Result = Awaited<ReturnType<typeof api.runModelReviewBenchmark>>;
type Entry = { model: string; revision: number; result?: Result; failed?: ModelFailure };
type Props = { draft: { apiBaseUrl: string; model: string; apiKey: string; fallbacks: string }; revision: number; valid: boolean; english: boolean };

const rubricUk: Record<string, string> = {
  line: "Визначити рядок з помилковим порівнянням.",
  boundary: "Знайти граничне значення, на якому поведінка не відповідає вимозі.",
  expected: "Передбачити результат згідно з вимогою.",
  actual: "Передбачити фактичний результат на цій межі.",
  fix: "Визначити правильний оператор порівняння з рівністю.",
};

export function ModelBenchmark({ draft, revision, valid, english }: Props) {
  const t = (en: string, uk: string) => english ? en : uk;
  const primary = draft.model;
  const models = Array.from(new Set([primary, ...draft.fallbacks.split(",").map(value => value.trim()).filter(Boolean)])).filter(Boolean);
  const [selected, setSelected] = useState("");
  const model = models.includes(selected) ? selected : primary;
  const [preview, setPreview] = useState<BenchmarkCase | null>(null);
  const [busy, setBusy] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const lock = useRef(false);
  const visible = entries.filter(item => item.revision === revision);

  async function loadCase() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setPreviewError(false);
    try {
      const response = await api.getModelReviewBenchmark();
      setPreview(response);
    } catch {
      setPreviewError(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function runCase() {
    if (!preview || !valid || !models.includes(model) || lock.current) return;
    lock.current = true;
    setBusy(true);
    const modelAtClick = model;
    const revisionAtClick = revision;
    // Replace that model's old result. Never record the request payload.
    setEntries(previous => previous.filter(item => item.revision === revisionAtClick && item.model !== modelAtClick));
    try {
      const result = await api.runModelReviewBenchmark({ api_base_url: draft.apiBaseUrl, model: modelAtClick,
        api_key: draft.apiKey, fallback_models: [] });
      if (result.case_id !== preview.case_id || result.executed !== false) throw new Error("unexpected benchmark result");
      setEntries(previous => [...previous, { model: modelAtClick, revision: revisionAtClick, result }]);
    } catch (failure: unknown) {
      // Store only an allowlisted diagnostic code, never the provider error.
      setEntries(previous => [...previous, { model: modelAtClick, revision: revisionAtClick, failed: classifyModelFailure(failure) }]);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="model-benchmark-title" className="space-y-3 rounded-lg border border-stone-200 bg-white p-4">
      <h4 id="model-benchmark-title" className="font-semibold">{t("Optional code review benchmark", "Додатковий тест рев’ю коду")}</h4>
      <p className="text-sm text-stone-600">{t("One synthetic boundary case. Test models individually and compare the named checks, not overall model quality.", "Один синтетичний приклад на граничне значення. Перевіряй моделі окремо й порівнюй лише конкретні критерії, а не загальну якість.")}</p>
      {!preview ? <>
        <Button type="button" variant="secondary" onClick={loadCase} disabled={busy}>{busy ? t("Loading…", "Завантажуємо…") : t("Preview the fixed case", "Переглянути зразок")}</Button>
        {previewError && <p className="text-sm text-amber-900" role="alert">{t("Benchmark case unavailable. No provider request was sent.", "Зразок недоступний. Запит провайдеру не надсилався.")}</p>}
      </> : <>
        <div className="rounded-lg bg-stone-50 p-3">
          <p className="text-xs font-semibold uppercase tracking-wide text-stone-500">{t("Requirement", "Вимога")} · {preview.case_id}</p>
          <p className="mt-2 text-sm">{!english && preview.case_id === "delivery-boundary-v1" ? "Безкоштовна доставка для суми замовлення від 100 включно." : preview.requirement}</p>
          <pre dir="ltr" className="mt-2 overflow-x-auto rounded bg-stone-900 p-3 text-sm text-emerald-200"><code>{preview.code}</code></pre>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">{preview.rubric.map(item => <li key={item.id}>{english ? item.description : rubricUk[item.id] ?? item.description}</li>)}</ul>
        </div>
        <label className="block text-sm font-semibold">{t("Model to test", "Модель для перевірки")}
          <select value={model} disabled={busy} onChange={event => setSelected(event.target.value)} className="mt-1 block w-full rounded-lg border border-stone-300 p-2 text-sm">
            {models.map(value => <option key={value} value={value}>{value}{value === primary ? t(" (primary)", " (основна)") : t(" (fallback)", " (резервна)")}</option>)}
          </select>
        </label>
        <p className="text-xs text-stone-500">{t("Clicking Run shares your entered key and this fixed synthetic problem via the server. No learner data is sent. No automatic fallback switch; the server may retry the same selected model once on transport failure. May consume quota.", "Натискання «Запустити» передає введений ключ та фіксовану задачу через сервер. Дані учня не передаються. Без переходу на резервну модель; сервер може один раз повторити запит до тієї самої моделі при збої. Може використати ліміт.")}</p>
        <Button type="button" variant="secondary" onClick={runCase} disabled={!valid || !model || busy}>{busy ? t("Running…", "Перевіряємо…") : t("Run selected model", "Запустити обрану модель")}</Button>
        <div aria-live="polite" className="space-y-3">
          {visible.map(item => <div key={item.model} className="rounded-lg border border-stone-200 p-3">
            <p className="break-all font-semibold text-sm">{item.model}</p>
            {item.failed ? <p className="mt-2 text-sm text-amber-900">{modelFailureMessage(item.failed, english)} {t("No score.", "Без оцінки.")}</p> : item.result && <>
              <p className="mt-2 font-bold text-lg">{item.result.met_count}/{item.result.check_count} {t("checks met", "критеріїв виконано")}</p>
              <ul className="mt-2 space-y-1 text-sm">{item.result.checks.map(check => <li key={check.id} className={check.met ? "text-emerald-800" : "text-amber-900"}><strong>{check.met ? t("Met", "Є") : t("Missed", "Немає")}:</strong> {english ? check.description : rubricUk[check.id] ?? check.description}</li>)}</ul>
            </>}
          </div>)}
          {visible.length === 0 && <p className="text-xs text-stone-500">{t("No result for the current configuration.", "Немає результату для поточної конфігурації.")}</p>}
        </div>
      </>}
      <p className="text-xs text-stone-500">{t("This example is deterministic; the code is not executed. One response is not a quality ranking, a reliability guarantee, or evidence of your knowledge.", "Це детермінований зразок; код не виконується. Одна відповідь не є рейтингом якості, гарантією надійності або доказом твоїх знань.")}</p>
    </section>
  );
}
