export type Packet = { id: number; goal: string; scope: string; after: number[]; check: string };
export type IntegrationContract = {
  outcome: string;
  invariant: string;
  acceptance: string;
  evidenceOwner: "self" | number | null;
};

export function missingIntegrationFields(packets: readonly Packet[], contract: IntegrationContract): (keyof IntegrationContract)[] {
  const missing: (keyof IntegrationContract)[] = [];
  for (const field of ["outcome", "invariant", "acceptance"] as const) {
    if (!contract[field].trim()) missing.push(field);
  }
  if (contract.evidenceOwner !== "self" && !packets.some(packet => packet.id === contract.evidenceOwner)) {
    missing.push("evidenceOwner");
  }
  return missing;
}

function scopes(packet: Packet) {
  return [...new Set(packet.scope.split(/\r?\n/).map(s => s.trim()).filter(Boolean))];
}

export function analyzePackets(packets: Packet[]) {
  const owners = new Map<string, number[]>();
  for (const packet of packets) for (const scope of scopes(packet)) {
    owners.set(scope, [...(owners.get(scope) || []), packet.id]);
  }
  const overlaps = [...owners].filter(([, ids]) => ids.length > 1);
  const invalidDependencies = packets.flatMap(p => p.after.filter(id => id === p.id || !packets.some(q => q.id === id)).map(id => [p.id, id]));
  const remaining = new Map(packets.map(p => [p.id, new Set(p.after)]));
  const waves: number[][] = [];
  while (remaining.size) {
    const ready = [...remaining].filter(([, deps]) => deps.size === 0).map(([id]) => id);
    if (!ready.length) break;
    waves.push(ready);
    for (const id of ready) remaining.delete(id);
    for (const deps of remaining.values()) for (const id of ready) deps.delete(id);
  }
  return { overlaps, invalidDependencies, blocked: [...remaining.keys()], waves,
    incomplete: packets.filter(p => !p.goal.trim() || !scopes(p).length || !p.check.trim()).map(p => p.id) };
}

export function composeHandoff(packets: Packet[], en: boolean, contract: IntegrationContract) {
  const report = analyzePackets(packets);
  if (report.overlaps.length || report.invalidDependencies.length || report.blocked.length || report.incomplete.length || missingIntegrationFields(packets, contract).length) return null;
  const t = (a: string, b: string) => en ? a : b;
  return [
    t("Parallel agent work plan — proposed, not verified", "План паралельної роботи агентів — пропозиція, не перевірка"),
    t("Each agent checks actual repository scope and current changes before editing. Literal scope checks cannot prove conflict-free work. Do not merge automatically.", "Перед змінами кожен агент перевіряє фактичні межі репозиторію та поточні зміни. Збіги рядків не доводять відсутність конфліктів. Не зливати автоматично."),
    "",
    t("Shared task contract (planned)", "Спільний контракт задачі (план)"),
    `${t("Combined outcome", "Спільний результат")}: ${contract.outcome.trim()}`,
    `${t("Must remain unchanged", "Має залишитися незмінним")}: ${contract.invariant.trim()}`,
    `${t("Integrated acceptance check and expected result", "Спільна приймальна перевірка та очікуваний результат")}: ${contract.acceptance.trim()}`,
    ...report.waves.map((ids, index) => [
      `\n${t("Wave", "Етап")} ${index + 1}`,
      ...ids.map(id => {
        const p = packets.find(q => q.id === id)!;
        return [`- ${t("Agent", "Агент")} ${id}: ${p.goal.trim()}`, `  ${t("Exclusive scope", "Власна зона")}: ${scopes(p).join("; ")}`, `  ${t("Verify", "Перевірити")}: ${p.check.trim()}`].join("\n");
      }),
      t("Checkpoint: inspect changes, actual test results and conflicts before advancing.", "Контроль: перевірити зміни, фактичні результати тестів і конфлікти до наступного етапу."),
    ].join("\n")),
    "",
    t("Final integration checkpoint — after all waves, not performed", "Фінальна перевірка інтеграції — після всіх етапів, не виконано"),
    `${t("Evidence owner", "Відповідальний за докази")}: ${contract.evidenceOwner === "self" ? t("Me (manual)", "Я (вручну)") : `${t("Agent", "Агент")} ${contract.evidenceOwner}`}`,
    t("Review the combined change against the shared outcome and unchanged constraint, perform the planned integrated acceptance check, and record the actual observation for human review. Individual packet results alone do not establish the combined result. No automatic acceptance or merge.", "Зіставте спільну зміну з результатом і незмінною умовою, виконайте заплановану спільну приймальну перевірку та запишіть фактичне спостереження для ручного огляду. Окремі результати пакетів самі по собі не доводять спільний результат. Без автоматичного прийняття чи злиття."),
  ].join("\n");
}
