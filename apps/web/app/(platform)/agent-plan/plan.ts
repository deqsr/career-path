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

type PathConflict = { kind: "equivalent" | "nested"; scopes: string[]; ids: number[] };

/** Lexical repository-relative paths only; never resolve the filesystem, globs or aliases. */
function relativeScope(scope: string): string | null {
  const path = scope.replace(/\\/g, "/");
  if (path.startsWith("/") || path.startsWith("~") || path.includes(":")) return null;
  const parts = path.split("/").filter(part => part !== "" && part !== ".");
  if (parts.includes("..")) return null;
  return parts.join("/"); // an explicit "." denotes the whole repository
}

export function analyzePackets(packets: Packet[]) {
  const owners = new Map<string, number[]>();
  const pathOwners = new Map<string, { ids: Set<number>; spellings: Set<string> }>();
  for (const packet of packets) for (const scope of scopes(packet)) {
    owners.set(scope, [...(owners.get(scope) || []), packet.id]);
    const path = relativeScope(scope);
    if (path !== null) {
      const entry = pathOwners.get(path) ?? { ids: new Set<number>(), spellings: new Set<string>() };
      entry.ids.add(packet.id);
      entry.spellings.add(scope);
      pathOwners.set(path, entry);
    }
  }
  const overlaps = [...owners].filter(([, ids]) => ids.length > 1);
  const pathOverlaps: PathConflict[] = [];
  for (const [path, entry] of pathOwners) {
    if (entry.ids.size > 1 && entry.spellings.size > 1) {
      pathOverlaps.push({ kind: "equivalent", scopes: [...entry.spellings], ids: [...entry.ids] });
    }
    if (!path) continue;
    // Check complete ancestor segments, not string prefixes (src/api != src/api-old).
    // The map avoids pairwise comparisons over potentially many scope lines.
    let ancestor = "";
    for (const part of path.split("/")) {
      const parent = pathOwners.get(ancestor);
      if (parent) {
        const ids = [...new Set([...parent.ids, ...entry.ids])];
        if (ids.length > 1) pathOverlaps.push({ kind: "nested", scopes: [ancestor || ".", path], ids });
      }
      ancestor = ancestor ? `${ancestor}/${part}` : part;
    }
  }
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
  return { overlaps, pathOverlaps, invalidDependencies, blocked: [...remaining.keys()], waves,
    incomplete: packets.filter(p => !p.goal.trim() || !scopes(p).length || !p.check.trim()).map(p => p.id) };
}

export function composeHandoff(packets: Packet[], en: boolean, contract: IntegrationContract) {
  const report = analyzePackets(packets);
  if (report.overlaps.length || report.pathOverlaps.length || report.invalidDependencies.length || report.blocked.length || report.incomplete.length || missingIntegrationFields(packets, contract).length) return null;
  const t = (a: string, b: string) => en ? a : b;
  return [
    t("Parallel agent work plan — proposed, not verified", "План паралельної роботи агентів — пропозиція, не перевірка"),
    t("Each agent checks actual repository scope and current changes before editing. Exact and lexical path checks cannot prove conflict-free work. Inspect actual paths, aliases and shared contracts; do not merge automatically.", "Перед змінами кожен агент перевіряє фактичні межі репозиторію та поточні зміни. Точні й лексичні перевірки шляхів не доводять відсутність конфліктів. Перевірте фактичні шляхи, псевдоніми та спільні контракти; не зливати автоматично."),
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
