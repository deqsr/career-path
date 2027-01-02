/** Accept independently reviewed module display only; never import progress. */
type ModuleSource = { id: string; title: string; summary: string; sequence: number };
export function reviewedCurrentModuleText(source: ModuleSource, response: unknown, locale: string) {
  if (!response || typeof response !== "object" || locale !== "en") return null;
  const detail = response as Record<string, unknown>;
  if (detail.id !== source.id || detail.sequence !== source.sequence || detail.module_text_locale !== locale
      || typeof detail.title !== "string" || !detail.title.trim()
      || typeof detail.summary !== "string" || (source.summary.trim() && !detail.summary.trim())) return null;
  return { title: detail.title, summary: detail.summary };
}
