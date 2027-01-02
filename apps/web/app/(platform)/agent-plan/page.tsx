"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import { hasEphemeralHandoffData, useEphemeralHandoffGuard } from "@/hooks/useEphemeralHandoffGuard";
import { analyzePackets, composeHandoff, missingIntegrationFields, type IntegrationContract, type Packet } from "./plan";

const blank = (id: number): Packet => ({ id, goal: "", scope: "", after: [], check: "" });

export default function AgentPlanPage() {
  const { locale } = useTranslation();
  const en = locale === "en";
  const t = (a: string, b: string) => en ? a : b;
  const [packets, setPackets] = useState<Packet[]>([blank(1), blank(2)]);
  const [contract, setContract] = useState<IntegrationContract>({ outcome: "", invariant: "", acceptance: "", evidenceOwner: null });
  useEphemeralHandoffGuard(hasEphemeralHandoffData([
    contract.outcome, contract.invariant, contract.acceptance, contract.evidenceOwner === null ? "" : String(contract.evidenceOwner),
    ...packets.flatMap(packet => [packet.goal, packet.scope, packet.check, ...packet.after.map(String)]),
  ]));
  const nextId = useRef(3);
  const copyRevision = useRef(0);
  const [receipt, setReceipt] = useState("");
  const result = analyzePackets(packets);
  const integrationMissing = missingIntegrationFields(packets, contract);
  const handoff = composeHandoff(packets, en, contract);
  const integrationLabels: Record<keyof IntegrationContract, string> = {
    outcome: t("Combined outcome", "Спільний результат"),
    invariant: t("What must remain unchanged?", "Що має залишитися незмінним?"),
    acceptance: t("Integrated acceptance check and expected result", "Спільна приймальна перевірка та очікуваний результат"),
    evidenceOwner: t("Final integration evidence owner", "Відповідальний за фінальні докази інтеграції"),
  };
  function change(next: Packet[]) {
    copyRevision.current++;
    setReceipt("");
    setPackets(next);
    setContract(previous => typeof previous.evidenceOwner === "number" && !next.some(packet => packet.id === previous.evidenceOwner)
      ? { ...previous, evidenceOwner: null } : previous);
  }
  function updateContract(update: Partial<IntegrationContract>) {
    copyRevision.current++;
    setReceipt("");
    setContract(previous => ({ ...previous, ...update }));
  }
  function update(id: number, update: Partial<Packet>) {
    change(packets.map(p => p.id === id ? { ...p, ...update } : p));
  }
  async function copy() {
    if (!handoff) return;
    const rev = ++copyRevision.current;
    setReceipt("");
    try {
      await navigator.clipboard.writeText(handoff);
      if (rev === copyRevision.current) setReceipt(t("Copied.", "Скопійовано."));
    } catch {
      if (rev === copyRevision.current) setReceipt(t("Clipboard unavailable; select the plan manually.", "Буфер недоступний; виділіть план вручну."));
    }
  }
  const field = "mt-1 w-full min-w-0 rounded-lg border border-stone-300 p-2 text-sm";
  return <section aria-labelledby="agent-plan-title" className="mx-auto max-w-5xl space-y-5 min-w-0">
    <header className="rounded-2xl bg-indigo-50 border border-indigo-200 p-5">
      <h1 id="agent-plan-title" className="text-3xl font-bold">{t("Coordinate AI agents", "Координуйте AI-агентів")}</h1>
      <p className="mt-2 text-stone-700">{t("Split a real task into independent work packets. Check explicit scope conflicts and dependencies before giving the work to separate agents.", "Розділіть реальну задачу на незалежні пакети. Перевірте явні конфлікти зон та залежності до передачі роботи окремим агентам.")}</p>
      <p className="mt-2 text-sm text-stone-600">{t("Local planning only: no agents are launched, nothing is sent or counted as verified. Entries exist only in this tab; copy your work before leaving. Do not enter secrets or private data.", "Лише локальне планування: агенти не запускаються, дані не надсилаються й не зараховуються як перевірені. Записи існують лише в цій вкладці; скопіюйте роботу перед виходом. Не вводьте секрети чи приватні дані.")}</p>
      <Link className="mt-3 inline-block underline text-indigo-700" href="/ai-workbench">{t("Back to AI workbench", "До майстерні AI")}</Link>
    </header>
    <section aria-labelledby="shared-task-contract" className="min-w-0 space-y-3 rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
      <h2 id="shared-task-contract" className="text-xl font-semibold">{t("Shared task contract", "Спільний контракт задачі")}</h2>
      <p className="text-sm text-stone-700">{t("Define the combined result before splitting work. Individual agents may satisfy their own checks while the integrated result still fails. These are planned checks, not evidence.", "Визначте спільний результат перед розподілом роботи. Окремі агенти можуть виконати свої перевірки, а спільний результат — не працювати. Це заплановані перевірки, а не докази.")}</p>
      <div className="grid min-w-0 gap-3 sm:grid-cols-2">
        <label className="block min-w-0 text-sm font-medium">{integrationLabels.outcome}
          <textarea value={contract.outcome} maxLength={1000} rows={2} className={field} onChange={event => updateContract({ outcome: event.target.value })} placeholder={t("e.g. User can filter tasks without changing saved records", "Напр., користувач може фільтрувати задачі без зміни збережених записів")} />
        </label>
        <label className="block min-w-0 text-sm font-medium">{integrationLabels.invariant}
          <textarea value={contract.invariant} maxLength={1000} rows={2} className={field} onChange={event => updateContract({ invariant: event.target.value })} placeholder={t("e.g. Existing API response and records stay compatible", "Напр., чинна відповідь API і записи залишаються сумісними")} />
        </label>
      </div>
      <label className="block text-sm font-medium">{integrationLabels.acceptance}
        <textarea value={contract.acceptance} maxLength={1500} rows={3} className={field} onChange={event => updateContract({ acceptance: event.target.value })} placeholder={t("e.g. With both changes applied, filter active tasks; only active rows appear, stored data remains unchanged", "Напр., з обома змінами відфільтрувати активні задачі: видимі лише активні, збережені дані незмінні")} />
      </label>
      <label className="block text-sm font-medium">{integrationLabels.evidenceOwner}
        <select value={contract.evidenceOwner === null ? "" : String(contract.evidenceOwner)} className={field} onChange={event => {
          const value = event.target.value;
          updateContract({ evidenceOwner: value === "self" ? "self" : packets.find(packet => String(packet.id) === value)?.id ?? null });
        }}>
          <option value="">{t("Choose who prepares evidence after all waves…", "Оберіть, хто підготує докази після всіх етапів…")}</option>
          <option value="self">{t("Me (manual)", "Я (вручну)")}</option>
          {packets.map(packet => <option key={packet.id} value={packet.id}>{t("Agent", "Агент")} {packet.id}</option>)}
        </select>
      </label>
      <p className="text-xs text-stone-600">{t("The owner records the combined check for human review. Selecting an owner never launches a model, agent or test.", "Відповідальний записує спільну перевірку для ручного огляду. Вибір відповідального не запускає модель, агента чи тест.")}</p>
    </section>
    <div className="grid gap-4 md:grid-cols-2">
      {packets.map(p => <section className="min-w-0 rounded-xl border border-stone-200 bg-white p-4 space-y-3" key={p.id}>
        <div className="flex items-center justify-between gap-2"><h2 className="text-lg font-bold">{t("Agent", "Агент")} {p.id}</h2><button type="button" disabled={packets.length <= 2} onClick={() => change(packets.filter(q => q.id !== p.id).map(q => ({ ...q, after: q.after.filter(id => id !== p.id) })))} className="text-sm text-rose-700 min-h-11 disabled:opacity-40">{t("Remove", "Видалити")}</button></div>
        <label className="block text-sm font-medium">{t("One goal", "Одна ціль")}<textarea value={p.goal} maxLength={1000} rows={2} className={field} onChange={e => update(p.id, { goal: e.target.value })} /></label>
        <label className="block text-sm font-medium">{t("Exclusive files or modules (one exact scope per line)", "Власні файли чи модулі (одна точна зона на рядок)")}<textarea value={p.scope} maxLength={2000} rows={3} className={field + " font-mono"} onChange={e => update(p.id, { scope: e.target.value })} /></label>
        <fieldset className="space-y-1"><legend className="text-sm font-medium">{t("Wait for", "Чекати на")}</legend>
          {packets.filter(q => q.id !== p.id).map(q => <label className="flex items-center gap-2 min-h-9 text-sm" key={q.id}><input type="checkbox" checked={p.after.includes(q.id)} onChange={e => update(p.id, { after: e.target.checked ? [...p.after, q.id] : p.after.filter(id => id !== q.id) })} />{t("Agent", "Агент")} {q.id}</label>)}
        </fieldset>
        <label className="block text-sm font-medium">{t("Acceptance check and expected result", "Перевірка та очікуваний результат")}<textarea value={p.check} maxLength={1500} rows={3} className={field} onChange={e => update(p.id, { check: e.target.value })} /></label>
      </section>)}
    </div>
    <button type="button" disabled={packets.length >= 5} onClick={() => change([...packets, blank(nextId.current++)])} className="rounded-lg border border-indigo-200 px-4 min-h-11 text-indigo-700 disabled:opacity-50">{t("Add agent", "Додати агента")}</button>
    <section className="rounded-xl border border-stone-200 p-4 space-y-3">
      <h2 className="text-xl font-bold">{t("Plan checks", "Перевірки плану")}</h2>
      <p className="text-sm text-stone-700">{t("Checks identical scope lines, equivalent relative path spellings and parent/child paths across agents. This is lexical only: absolute paths, '..', case, symlinks, wildcard expansion, aliases and shared contracts require human review. Narrow overlapping exclusive scopes or assign them to one packet.", "Перевіряються ідентичні рядки зон, еквівалентні записи відносних шляхів і вкладені шляхи різних агентів. Це лише лексична перевірка: абсолютні шляхи, '..', регістр, символічні посилання, розкриття шаблонів, псевдоніми та спільні контракти потребують ручного огляду. Звузьте зони, що перетинаються, або передайте їх одному пакету.")}</p>
      <div role="status" className="text-sm space-y-2">
        {integrationMissing.length > 0 && <p className="text-amber-900">{t("Shared contract missing:", "Бракує у спільному контракті:")} {integrationMissing.map(field => integrationLabels[field]).join("; ")}</p>}
        {result.incomplete.length > 0 && <p className="text-amber-900">{t("Missing fields:", "Відсутні поля:")} {result.incomplete.join(", ")}</p>}
        {result.overlaps.map(([name, ids]) => <p key={name} className="text-rose-800 break-all">{t("Duplicate scope:", "Повторна зона:")} {name} ({ids.join(", ")})</p>)}
        {result.pathOverlaps.map(conflict => <p key={JSON.stringify([conflict.kind, conflict.scopes])} className="text-rose-800 break-all">{conflict.kind === "equivalent" ? t("Equivalent path scopes:", "Еквівалентні шляхи:") : t("Nested path scopes:", "Вкладені шляхи:")} {conflict.scopes.join(" ↔ ")} ({conflict.ids.join(", ")})</p>)}
        {result.blocked.length > 0 && <p className="text-rose-800">{t("Dependency cycle or blocked by one:", "Цикл залежностей або блокування через нього:")} {result.blocked.join(", ")}</p>}
        {result.overlaps.length > 0 || result.pathOverlaps.length > 0 ? <p>{t("Resolve overlapping scopes before using the parallel work order.", "Усуньте перетин зон, перш ніж використовувати порядок паралельної роботи.")}</p>
          : result.waves.map((ids, i) => <p key={i}>{t("Wave", "Етап")} {i + 1}: {ids.map(id => t("Agent", "Агент") + " " + id).join(", ")}</p>)}
        {handoff && <p className="text-emerald-800">{t("Draft is structurally ready for human review, not approved.", "Чернетка структурно готова до ручного огляду, не схвалена.")}</p>}
      </div>
      <label className="block text-sm font-medium">{t("Handoff", "Передача роботи")}<textarea readOnly value={handoff ?? ""} rows={8} className={field + " font-mono"} placeholder={t("Resolve the plan issues to prepare a handoff.", "Виправте проблеми плану, щоб підготувати передачу.")} /></label>
      <button type="button" disabled={!handoff} onClick={copy} className="rounded-lg bg-indigo-700 text-white px-4 min-h-11 disabled:opacity-50">{t("Copy proposed handoff", "Скопіювати запропоновану передачу")}</button>
      <p role="status" className="text-sm">{receipt}</p>
    </section>
  </section>;
}
