"use client";

import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/Button";
import { api, ApiError } from "@/lib/api";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { isSettingsOffline } from "./connection";
import { ModelTestElapsed } from "./ModelTestElapsed";
import { ModelComparisonReport } from "./ModelComparisonReport";
import { matchesAuthoredRubric, PastedModelReview } from "./PastedModelReview";
import { classifyModelFailure, modelFailureMessage, type ModelFailure } from "./modelTestFailure";

type BenchmarkCase = Awaited<ReturnType<typeof api.getModelReviewBenchmark>>;
type Result = Awaited<ReturnType<typeof api.runModelReviewBenchmark>>;
type Entry = { epoch: number; model: string; caseId: string; revision: number; result?: Result; failed?: ModelFailure; retryFailed?: ModelFailure };
type Props = { draft: { apiBaseUrl: string; model: string; apiKey: string; fallbacks: string }; revision: number; valid: boolean; english: boolean; offline?: boolean };

const defaultRubricUk: Record<string, string> = {
  line: "Визначити рядок з помилковим порівнянням.",
  boundary: "Знайти граничне значення, на якому поведінка не відповідає вимозі.",
  expected: "Передбачити результат згідно з вимогою.",
  actual: "Передбачити фактичний результат на цій межі.",
  fix: "Визначити правильний оператор порівняння з рівністю.",
};

const sharedRubricUk: Record<string, string> = {
  line: "Визначити рядок, що оголошує спільний стан за замовчуванням.",
  first: "Передбачити фактичний результат першого виклику.",
  second: "Передбачити фактичний результат другого виклику.",
  expected: "Визначити необхідний результат другого виклику.",
  cause: "Розпізнати повторне використання змінюваного значення за замовчуванням.",
};

function rubricLabel(caseId: string, item: { id: string; description: string }, english: boolean) {
  if (english) return item.description;
  const labels = caseId === "shared-default-list-v1" ? sharedRubricUk : caseId === "delivery-boundary-v1" ? defaultRubricUk : {};
  return labels[item.id] ?? item.description;
}

function caseLabel(caseId: string, english: boolean) {
  if (caseId === "delivery-boundary-v1") return english ? "Delivery boundary" : "Межа безкоштовної доставки";
  if (caseId === "shared-default-list-v1") return english ? "Persistent default state" : "Спільний стан за замовчуванням";
  return caseId;
}

function requirementLabel(item: BenchmarkCase, english: boolean) {
  if (english) return item.requirement;
  if (item.case_id === "delivery-boundary-v1") return "Безкоштовна доставка для суми замовлення від 100 включно.";
  if (item.case_id === "shared-default-list-v1") return "Кожен виклик без явно переданої історії починається з незалежного порожнього списку. Обидва послідовні виклики remember(10) та remember(20) мають повертати 1.";
  return item.requirement;
}

export function ModelBenchmark({ draft, revision, valid, english, offline = false }: Props) {
  const t = (en: string, uk: string) => english ? en : uk;
  const epoch = useAuthStore(state => state.sessionEpoch);
  const primary = draft.model;
  const models = Array.from(new Set([primary, ...draft.fallbacks.split(",").map(value => value.trim()).filter(Boolean)])).filter(Boolean);
  const [selected, setSelected] = useState("");
  const model = models.includes(selected) ? selected : primary;
  const [catalog, setCatalog] = useState<BenchmarkCase[]>([]);
  const [chosenCase, setChosenCase] = useState("delivery-boundary-v1");
  const preview = catalog.find(item => item.case_id === chosenCase) ?? catalog[0] ?? null;
  const [busy, setBusy] = useState(false);
  const [previewError, setPreviewError] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([]);
  const [testingEntry, setTestingEntry] = useState<{ model: string; caseId: string; revision: number } | null>(null);
  const lock = useRef(false);
  const previewButton = useRef<HTMLButtonElement>(null);
  const caseSelect = useRef<HTMLSelectElement>(null);
  const focusCase = useRef(false);
  useEffect(() => {
    if (preview && focusCase.current) {
      focusCase.current = false;
      if (document.activeElement === document.body || document.activeElement === previewButton.current) caseSelect.current?.focus();
    }
  }, [preview]);
  const currentEntries = entries.filter(item => item.epoch === epoch);
  const visible = currentEntries.filter(item => item.revision === revision && item.caseId === preview?.case_id);

  async function loadCase() {
    if (lock.current || isSettingsOffline()) return;
    lock.current = true;
    setBusy(true);
    setPreviewError(false);
    try {
      let cases: BenchmarkCase[];
      try {
        cases = (await api.getModelReviewBenchmarkCases()).cases;
      } catch (failure: unknown) {
        // Old servers may expose only the original fixed case. No provider call.
        if (!(failure instanceof ApiError) || failure.status !== 404 || isSettingsOffline()) throw failure;
        cases = [await api.getModelReviewBenchmark()];
      }
      if (!Array.isArray(cases) || cases.length === 0) throw new Error("empty catalog");
      focusCase.current = document.activeElement === document.body || document.activeElement === previewButton.current;
      setCatalog(cases);
      setChosenCase(cases.find(item => item.case_id === "delivery-boundary-v1")?.case_id ?? cases[0].case_id);
    } catch {
      setPreviewError(true);
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }

  async function runCase() {
    if (!preview || !valid || !models.includes(model) || lock.current || isSettingsOffline() || !isCurrentAuthSession(epoch)) return;
    lock.current = true;
    setBusy(true);
    const modelAtClick = model;
    const caseAtClick = preview.case_id;
    const revisionAtClick = revision;
    const sameSample = (item: Entry) => item.epoch === epoch && item.revision === revisionAtClick && item.model === modelAtClick && item.caseId === caseAtClick;
    const priorConfirmed = entries.some(item => sameSample(item) && Boolean(item.result));
    setTestingEntry({ model: modelAtClick, caseId: caseAtClick, revision: revisionAtClick });

    try {
      const result = await api.runModelReviewBenchmark({ api_base_url: draft.apiBaseUrl, model: modelAtClick,
        api_key: draft.apiKey, fallback_models: [] }, caseAtClick);
      if (!isCurrentAuthSession(epoch)) return;
      if (!matchesAuthoredRubric(result, caseAtClick, preview.rubric) || typeof result.limitations !== "string") {
        throw new Error("unexpected benchmark result");
      }
      setEntries(previous => [...previous.filter(item => item.epoch === epoch && item.revision === revisionAtClick && !sameSample(item)), { epoch, model: modelAtClick, caseId: caseAtClick, revision: revisionAtClick, result }]);
    } catch (failure: unknown) {
      if (!isCurrentAuthSession(epoch)) return;
      // Store only an allowlisted diagnostic code, never the provider error.
      const code = classifyModelFailure(failure);
      if (priorConfirmed) setEntries(previous => previous.map(item => sameSample(item) ? { ...item, retryFailed: code } : item));
      else setEntries(previous => [...previous.filter(item => item.epoch === epoch && item.revision === revisionAtClick && !sameSample(item)), { epoch, model: modelAtClick, caseId: caseAtClick, revision: revisionAtClick, failed: code }]);
    } finally {
      setTestingEntry(null);
      lock.current = false;
      setBusy(false);
    }
  }

  return (
    <section aria-labelledby="model-benchmark-title" className="min-w-0 space-y-3 rounded-lg border border-stone-200 bg-white p-3 sm:p-4">
      <h4 id="model-benchmark-title" className="font-semibold">{t("Optional code review benchmark", "Додатковий тест рев’ю коду")}</h4>
      <p className="text-sm text-stone-600">{t("Choose a synthetic review case. Test models individually on that case; compare the named checks, not overall model quality.", "Обери синтетичний приклад рев’ю. Перевіряй моделі окремо на ньому й порівнюй лише конкретні критерії, а не загальну якість.")}</p>
      {!preview ? <>
        <Button type="button" variant="secondary" ref={previewButton} className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={loadCase} disabled={busy || offline}>{busy ? t("Loading…", "Завантажуємо…") : t("Preview review cases", "Переглянути зразки")}</Button>
        {previewError && <p className="text-sm text-amber-900" role="alert">{t("Benchmark case unavailable. No provider request was sent.", "Зразок недоступний. Запит провайдеру не надсилався.")}</p>}
      </> : <>
        <label className="block text-sm font-semibold">{t("Review case", "Зразок рев’ю")}
          <select ref={caseSelect} value={preview.case_id} disabled={busy} onChange={event => setChosenCase(event.target.value)} className="mt-1 block min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-300 p-2 text-sm focus-visible:ring-2 focus-visible:ring-indigo-500">
            {catalog.map(item => <option key={item.case_id} value={item.case_id}>{caseLabel(item.case_id, english)}</option>)}
          </select>
        </label>
        <div className="min-w-0 rounded-lg bg-stone-50 p-3">
          <p className="break-all text-xs font-semibold uppercase tracking-wide text-stone-500">{t("Requirement", "Вимога")} · {preview.case_id}</p>
          <p className="mt-2 text-sm">{requirementLabel(preview, english)}</p>
          <pre dir="ltr" tabIndex={0} aria-label={t("Review case code", "Код зразка рев’ю")} className="mt-2 max-w-full overflow-x-auto rounded bg-stone-900 p-3 text-sm text-emerald-200 focus-visible:ring-2 focus-visible:ring-indigo-500"><code>{preview.code}</code></pre>
          <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-stone-700">{preview.rubric.map(item => <li key={item.id}>{rubricLabel(preview.case_id, item, english)}</li>)}</ul>
        </div>
        <PastedModelReview key={`${epoch}:${preview.case_id}`} caseId={preview.case_id} english={english} offline={offline} disabled={busy}
          rubric={preview.rubric} configuredReceipts={visible.flatMap(item => item.result ? [{ model: item.model, result: item.result }] : [])} />
        <label className="block text-sm font-semibold">{t("Model to test", "Модель для перевірки")}
          <select value={model} disabled={busy} onChange={event => setSelected(event.target.value)} className="mt-1 block min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-300 p-2 text-sm focus-visible:ring-2 focus-visible:ring-indigo-500">
            {models.map(value => <option key={value} value={value}>{value}{value === primary ? t(" (primary)", " (основна)") : t(" (fallback)", " (резервна)")}</option>)}
          </select>
        </label>
        {model && <p className="break-all text-xs text-stone-600">{t("Selected model:", "Обрана модель:")} {model}</p>}
        <p className="text-xs text-stone-500">{t("Clicking Run shares your entered key and this fixed synthetic problem via the server. No learner data is sent. No automatic fallback switch; the server may retry the same selected model once on transport failure. May consume quota.", "Натискання «Запустити» передає введений ключ та фіксовану задачу через сервер. Дані учня не передаються. Без переходу на резервну модель; сервер може один раз повторити запит до тієї самої моделі при збої. Може використати ліміт.")}</p>
        <Button type="button" variant="secondary" className="h-auto min-h-11 max-w-full whitespace-normal py-2" onClick={runCase} disabled={!valid || !model || busy || offline}>{busy ? t("Running…", "Перевіряємо…") : t("Run selected model", "Запустити обрану модель")}</Button>
        <div role="status" className="min-w-0 space-y-3">
          {busy && <p className="text-xs text-stone-500">{t("Waiting for the selected model check…", "Очікуємо перевірку обраної моделі…")}</p>}
          {visible.map(item => <div key={item.model} className="rounded-lg border border-stone-200 p-3">
            <p className="break-all font-semibold text-sm">{item.model}</p>
            {item.result && ((testingEntry?.model === item.model && testingEntry.caseId === item.caseId && testingEntry.revision === item.revision) || item.retryFailed || offline) && <p className="text-xs text-stone-500">{t("Previous confirmed sample for this configuration.", "Попередній підтверджений зразок для цієї конфігурації.")}</p>}
            {item.retryFailed && <p className="mt-2 text-sm text-amber-900">{t("Latest retry:", "Останній повтор:")} {modelFailureMessage(item.retryFailed, english)} {t("No new score; report retains the previous sample.", "Нової оцінки немає; у звіті залишається попередній зразок.")}</p>}
            {item.failed ? <p className="mt-2 text-sm text-amber-900">{modelFailureMessage(item.failed, english)} {t("No score.", "Без оцінки.")}</p> : item.result && <>
              <p className="mt-2 font-bold text-lg">{item.result.met_count}/{item.result.check_count} {t("checks met", "критеріїв виконано")}</p>
              <ModelTestElapsed elapsed={item.result.server_elapsed_ms} english={english} />
              <ul className="mt-2 space-y-1 text-sm">{item.result.checks.map(check => <li key={check.id} className={check.met ? "text-emerald-800" : "text-amber-900"}><strong>{check.met ? t("Met", "Є") : t("Missed", "Немає")}:</strong> {rubricLabel(item.caseId, check, english)}</li>)}</ul>
            </>}
          </div>)}
          {visible.length === 0 && <p className="text-xs text-stone-500">{t("No result for this case and current configuration.", "Немає результату для цього зразка й поточної конфігурації.")}</p>}
        </div>
        <ModelComparisonReport cases={catalog} models={models} entries={currentEntries} revision={revision} busy={busy} english={english}
          caseLabel={caseLabel} rubricLabel={rubricLabel} />
      </>}
      <p className="text-xs text-stone-500">{t("This example is deterministic; the code is not executed. One response is not a quality ranking, a reliability guarantee, or evidence of your knowledge.", "Це детермінований зразок; код не виконується. Одна відповідь не є рейтингом якості, гарантією надійності або доказом твоїх знань.")}</p>
    </section>
  );
}
