export const DISCOVERY_ITEMS = [
  { href: "/agent-plan", en: "Coordinate AI agents", uk: "Координувати AI-агентів", aliases: "agent plan parallel handoff агенти паралельна робота" },
  { href: "/review-readiness", en: "Review readiness", uk: "Готовність до рев’ю", aliases: "review claims verification PR перевірка тверджень ревью" },
  { href: "/evidence", en: "Evidence explorer", uk: "Докази навчання", aliases: "evidence explorer observations recall докази спостереження повторення" },
  { href: "/change-impact", en: "Trace change impact", uk: "Простежити вплив змін", aliases: "architecture dependency graph impact review архітектура залежності вплив зміни" },
  { href: "/ai-verification-path", en: "AI verification learning path", uk: "Маршрут перевірки з AI", aliases: "curated path developer workflow roadmap маршрут перевірка розробник курс" },
] as const;

export function normalizeNavSearch(value: string) {
  return value.toLocaleLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

export function matchesNavSearch(query: string, label: string, href: string, aliases = "") {
  const tokens = normalizeNavSearch(query).split(" ").filter(Boolean);
  const searchable = normalizeNavSearch(label + " " + href + " " + aliases);
  return tokens.every(token => searchable.includes(token));
}

export function discoverNavigation(query: string, pathname: string, locale: "en" | "uk") {
  return DISCOVERY_ITEMS.filter(item => normalizeNavSearch(query)
    ? matchesNavSearch(query, item[locale], item.href, item.aliases)
    : pathname === item.href || pathname.startsWith(item.href + "/"));
}
