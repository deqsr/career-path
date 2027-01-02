import { getMentorFallbackReason, mentorFallbackMessage, type MentorFallbackReason } from "./fallback";
import { exportModelLabel } from "./comparisonHandoff";

export type ExportableMentorMessage = {
  sender: "user" | "mentor";
  content: string;
  model?: string;
  fallbackReason?: MentorFallbackReason;
  ruleOnlyRequested?: boolean;
  localNotice?: string;
};

export type ConversationExportScope = "latest" | "all";

export function selectConversationMessages(messages: readonly ExportableMentorMessage[], scope: ConversationExportScope) {
  const visible = messages.filter(message => !message.localNotice && message.model !== "error" && message.content.trim());
  if (scope === "all") return visible;
  const lastQuestion = visible.findLastIndex(message => message.sender === "user");
  return lastQuestion < 0 ? [] : visible.slice(lastQuestion);
}

export function buildConversationMarkdown(
  messages: readonly ExportableMentorMessage[],
  scope: ConversationExportScope,
  english: boolean,
): string {
  const selected = selectConversationMessages(messages, scope);
  if (!selected.length) return "";
  const title = english ? "Mentor conversation" : "Діалог із наставником";
  const scopeLabel = scope === "all"
    ? (english ? "All loaded messages" : "Усі завантажені повідомлення")
    : (english ? "Latest question and subsequent replies" : "Останнє запитання й наступні відповіді");
  const intro = english
    ? "Visible message bodies only. Not verified mastery or proof of model identity. Review for private information before sharing."
    : "Лише тексти видимих повідомлень. Це не підтвердження майстерності чи ідентичності моделі. Перевір на приватну інформацію перед поширенням.";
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
    const body = message.content.replace(/\r\n?/g, "\n").split("\n").map(line => "> " + line).join("\n");
    return [heading, ...metadata, body].join("\n\n");
  });
  return [`# ${title}`, scopeLabel, intro, ...sections].join("\n\n");
}
