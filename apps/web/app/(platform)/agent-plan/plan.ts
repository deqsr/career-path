export type Packet = { id: number; goal: string; scope: string; after: number[]; check: string };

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

export function composeHandoff(packets: Packet[], en: boolean) {
  const report = analyzePackets(packets);
  if (report.overlaps.length || report.invalidDependencies.length || report.blocked.length || report.incomplete.length) return null;
  const t = (a: string, b: string) => en ? a : b;
  return [
    t("Parallel agent work plan — proposed, not verified", "План паралельної роботи агентів — пропозиція, не перевірка"),
    t("Each agent checks actual repository scope and current changes before editing. Literal scope checks cannot prove conflict-free work. Do not merge automatically.", "Перед змінами кожен агент перевіряє фактичні межі репозиторію та поточні зміни. Збіги рядків не доводять відсутність конфліктів. Не зливати автоматично."),
    ...report.waves.map((ids, index) => [
      `\n${t("Wave", "Етап")} ${index + 1}`,
      ...ids.map(id => {
        const p = packets.find(q => q.id === id)!;
        return [`- ${t("Agent", "Агент")} ${id}: ${p.goal.trim()}`, `  ${t("Exclusive scope", "Власна зона")}: ${scopes(p).join("; ")}`, `  ${t("Verify", "Перевірити")}: ${p.check.trim()}`].join("\n");
      }),
      t("Checkpoint: inspect changes, actual test results and conflicts before advancing.", "Контроль: перевірити зміни, фактичні результати тестів і конфлікти до наступного етапу."),
    ].join("\n")),
  ].join("\n");
}
