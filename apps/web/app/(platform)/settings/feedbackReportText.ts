export type FeedbackFields = {
  title: string;
  reproduction: string;
  expected: string;
  observed: string;
};

export type BrowserSignal = "online" | "offline" | "unknown";

export function buildFeedbackReport(fields: FeedbackFields, english: boolean, extras: {
  locale?: "en" | "uk";
  browser?: BrowserSignal;
}): string {
  const missing = english ? "(not provided)" : "(не вказано)";
  const line = (label: string, value: string) => label + "\n" + (value.trim() || missing);
  const parts = [
    english ? "Career Path — user feedback" : "Career Path — відгук користувача",
    line(english ? "Title" : "Назва", fields.title),
    line(english ? "Steps to reproduce" : "Кроки відтворення", fields.reproduction),
    line(english ? "Expected behavior" : "Очікувана поведінка", fields.expected),
    line(english ? "Observed behavior" : "Спостережувана поведінка", fields.observed),
  ];
  if (extras.locale) {
    parts.push((english ? "Interface locale: " : "Мова інтерфейсу: ") + extras.locale);
  }
  if (extras.browser) {
    const status = extras.browser === "offline"
      ? (english ? "offline reported" : "повідомлено про відсутність зв’язку")
      : extras.browser === "online"
        ? (english ? "online reported" : "повідомлено про наявність зв’язку")
        : (english ? "unknown" : "невідомо");
    parts.push((english ? "Browser connection signal at preview: " : "Сигнал зв’язку браузера під час підготовки: ") + status
      + (english ? " (not proof of server or provider availability)" : " (не доказ доступності сервера чи провайдера)"));
  }
  return parts.join("\n\n");
}
