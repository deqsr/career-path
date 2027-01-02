"use client";

import { useRef, useState } from "react";
import Link from "next/link";
import { useTranslation } from "@/lib/i18n";
import { hasEphemeralHandoffData, useEphemeralHandoffGuard } from "@/hooks/useEphemeralHandoffGuard";
import { analyzePackets, composeHandoff, type Packet } from "./plan";

const blank = (id: number): Packet => ({ id, goal: "", scope: "", after: [], check: "" });

export default function AgentPlanPage() {
  const { locale } = useTranslation();
  const en = locale === "en";
  const t = (a: string, b: string) => en ? a : b;
  const [packets, setPackets] = useState<Packet[]>([blank(1), blank(2)]);
  useEphemeralHandoffGuard(hasEphemeralHandoffData(packets.flatMap(packet => [packet.goal, packet.scope, packet.check, ...packet.after.map(String)])));
  const nextId = useRef(3);
  const copyRevision = useRef(0);
  const [receipt, setReceipt] = useState("");
  const result = analyzePackets(packets);
  const handoff = composeHandoff(packets, en);
  function change(next: Packet[]) {
    copyRevision.current++;
    setReceipt("");
    setPackets(next);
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
      <p className="text-sm text-stone-700">{t("Only identical trimmed scope lines are checked; related directories, aliases, shared contracts and indirect conflicts require human review.", "Перевіряються лише ідентичні рядки зон без крайніх пробілів; пов’язані каталоги, псевдоніми, спільні контракти та непрямі конфлікти потребують ручного огляду.")}</p>
      <div role="status" className="text-sm space-y-2">
        {result.incomplete.length > 0 && <p className="text-amber-900">{t("Missing fields:", "Відсутні поля:")} {result.incomplete.join(", ")}</p>}
        {result.overlaps.map(([name, ids]) => <p key={name} className="text-rose-800 break-all">{t("Duplicate scope:", "Повторна зона:")} {name} ({ids.join(", ")})</p>)}
        {result.blocked.length > 0 && <p className="text-rose-800">{t("Dependency cycle or blocked by one:", "Цикл залежностей або блокування через нього:")} {result.blocked.join(", ")}</p>}
        {result.waves.map((ids, i) => <p key={i}>{t("Wave", "Етап")} {i + 1}: {ids.map(id => t("Agent", "Агент") + " " + id).join(", ")}</p>)}
        {handoff && <p className="text-emerald-800">{t("Draft is structurally ready for human review, not approved.", "Чернетка структурно готова до ручного огляду, не схвалена.")}</p>}
      </div>
      <label className="block text-sm font-medium">{t("Handoff", "Передача роботи")}<textarea readOnly value={handoff ?? ""} rows={8} className={field + " font-mono"} placeholder={t("Resolve the plan issues to prepare a handoff.", "Виправте проблеми плану, щоб підготувати передачу.")} /></label>
      <button type="button" disabled={!handoff} onClick={copy} className="rounded-lg bg-indigo-700 text-white px-4 min-h-11 disabled:opacity-50">{t("Copy proposed handoff", "Скопіювати запропоновану передачу")}</button>
      <p role="status" className="text-sm">{receipt}</p>
    </section>
  </section>;
}
