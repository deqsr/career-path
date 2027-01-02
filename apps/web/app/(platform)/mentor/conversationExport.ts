import { getMentorFallbackReason, mentorFallbackMessage, type MentorFallbackReason } from "./fallback";
import { exportModelLabel } from "./comparisonHandoff";

export type ExportableMentorMessage = {
  id?: string;
  sender: "user" | "mentor";
  content: string;
  model?: string;
  fallbackReason?: MentorFallbackReason;
  ruleOnlyRequested?: boolean;
  localNotice?: string;
};

export type ConversationExportScope = "latest" | "all" | "selected";

export function selectConversationMessages(
  messages: readonly ExportableMentorMessage[],
  scope: ConversationExportScope,
  selection: readonly ExportableMentorMessage[] = [],
) {
  const visible = messages.filter(message => !message.localNotice && message.model !== "error" && message.content.trim());
  if (scope === "all") return visible;
  // Object identity deliberately prevents old history selections from matching
  // different messages if the server reuses a history index after reload.
  if (scope === "selected") return visible.filter(message => selection.includes(message));
  const lastQuestion = visible.findLastIndex(message => message.sender === "user");
  return lastQuestion < 0 ? [] : visible.slice(lastQuestion);
}

export function buildConversationMarkdown(
  messages: readonly ExportableMentorMessage[],
  scope: ConversationExportScope,
  english: boolean,
  selection: readonly ExportableMentorMessage[] = [],
  nextAction = "",
): string {
  const selected = selectConversationMessages(messages, scope, selection);
  if (!selected.length) return "";
  const title = english ? "Mentor conversation" : "Діалог із наставником";
  const scopeLabel = scope === "all"
    ? (english ? "All loaded messages" : "Усі завантажені повідомлення")
    : scope === "selected"
      ? (english
        ? `Selected messages (${selected.length} of ${selectConversationMessages(messages, "all").length}); other turns may be omitted.`
        : `Вибрані повідомлення (${selected.length} із ${selectConversationMessages(messages, "all").length}); інші репліки можуть бути пропущені.`)
      : (english ? "Latest question and subsequent replies" : "Останнє запитання й наступні відповіді");
  const intro = english
    ? "Visible message bodies only. Not verified mastery or proof of model identity. Review for private information before sharing."
    : "Лише тексти видимих повідомлень. Це не підтвердження майстерності чи ідентичності моделі. Перевір на приватну інформацію перед поширенням.";
  const quote = (value: string) => value.replace(/\r\n?/g, "\n").split("\n").map(line => "> " + line).join("\n");
  const sections = selected.map((message, index) => {
    const sender = message.sender === "user"
      ? (english ? "Learner" : "Учень")
      : (english ? "Mentor" : "Наставник");
    const heading = `## ${index + 1}. ${sender}`;
    const metadata: string[] = [];
    if (message.sender === "mentor") {
      const fallback = message.fallbackReason ?? getMentorFallbackReason(message);
      if (fallback) {
        metadata.push(exportModelLabel(undefined, true, english), mentorFallbackMessage(fallback, english));
      } else if (message.ruleOnlyRequested) {
        metadata.push(english
          ? "Unexpected reply: rule-based guidance was requested but not confirmed. AI output is unverified."
          : "Неочікувана відповідь: запитано підказку за правилами, але її не підтверджено. Відповідь ШІ не перевірено.");
      } else {
        // Like the manual answer-comparison handoff, omit suspicious or
        // connection-like metadata and never inspect the active settings.
        const safeLabel = message.model && !/(?:^|[\/._:-])[a-z0-9]{24,}(?:$|[\/._:-])|(?:^|[\/._:-])(?:token|secret|password|bearer|credential|api[-_]?key)(?:$|[\/._:-])/i.test(message.model)
          ? message.model : undefined;
        metadata.push(message.model && !safeLabel
          ? (english ? "Model label omitted; review manually" : "Назву моделі вилучено; перевір вручну")
          : exportModelLabel(safeLabel, false, english));
      }
    }
    // Quote every line so authored Markdown remains readable, while headings
    // inside the message cannot impersonate another transcript section.
    const body = quote(message.content);
    return [heading, ...metadata, body].join("\n\n");
  });
  const next = scope === "selected" ? nextAction.trim() : "";
  const action = next
    ? [english ? "## My next question or action" : "## Моє наступне запитання чи дія", quote(next)]
    : [];
  return [`# ${title}`, scopeLabel, intro, ...action, ...sections].join("\n\n");
}
