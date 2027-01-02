"use client";

import * as React from "react";
import { buildConversationMarkdown, selectConversationMessages, type ConversationExportScope, type ExportableMentorMessage } from "./conversationExport";

export function MentorConversationExport({ messages, english }: {
  messages: readonly ExportableMentorMessage[];
  english: boolean;
}) {
  const [scope, setScope] = React.useState<ConversationExportScope | "">("");
  const [selection, setSelection] = React.useState<ExportableMentorMessage[]>([]);
  const [nextAction, setNextAction] = React.useState("");
  const [preview, setPreview] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<"copied" | "unavailable" | null>(null);
  const copyVersion = React.useRef(0);
  const available = selectConversationMessages(messages, "all");
  const allCount = available.length;
  const latestCount = selectConversationMessages(messages, "latest").length;
  const selectedCount = selectConversationMessages(messages, "selected", selection).length;

  function invalidatePreview() {
    copyVersion.current++;
    setPreview(null);
    setStatus(null);
  }

  async function copyPreview() {
    if (!preview?.trim()) return;
    const version = ++copyVersion.current;
    try {
      await navigator.clipboard.writeText(preview);
      if (version === copyVersion.current) setStatus("copied");
    } catch {
      if (version === copyVersion.current) setStatus("unavailable");
    }
  }

  return (
    <details className="mt-2 max-h-[45vh] shrink-0 overflow-auto rounded-lg border border-stone-200 bg-white px-3 py-2 text-xs text-stone-700">
      <summary className="cursor-pointer font-semibold text-stone-800">
        {english ? "Copy conversation as Markdown" : "Копіювати діалог як Markdown"}
      </summary>
      <div className="mt-2 space-y-2">
        <p>
          {english
            ? "Prepare a local handoff from messages already shown here. Unsent drafts, hidden course context and connection settings are not included. Review and remove any secrets in message text before copying."
            : "Підготуй локальний підсумок із повідомлень, які вже показано тут. Ненадіслані чернетки, прихований контекст курсу й налаштування підключення не включено. Перевір текст і видали секрети перед копіюванням."}
        </p>
        {allCount === 0 ? (
          <p role="status">{english ? "No conversation messages to copy yet." : "Поки немає повідомлень для копіювання."}</p>
        ) : <>
          <div className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1 font-semibold">
              {english ? "Export scope" : "Що копіювати"}
              <select
                value={scope}
                onChange={event => {
                  const next = event.target.value;
                  setScope(next === "latest" || next === "all" || next === "selected" ? next : "");
                  setSelection([]);
                  setNextAction("");
                  invalidatePreview();
                }}
                className="mt-1 block w-full rounded border border-stone-300 bg-white p-2 font-normal"
              >
                <option value="">{english ? "Choose messages…" : "Обери повідомлення…"}</option>
                <option value="latest" disabled={!latestCount}>
                  {english ? "Latest question and subsequent replies" : "Останнє запитання й наступні відповіді"} ({latestCount})
                </option>
                <option value="selected">{english ? "Only messages I choose" : "Лише вибрані мною повідомлення"}</option>
                <option value="all">{english ? "All loaded messages" : "Усі завантажені повідомлення"} ({allCount})</option>
              </select>
            </label>
          </div>
          {scope === "selected" && <div className="space-y-2 rounded-lg border border-stone-200 bg-stone-50 p-2">
            <fieldset className="space-y-1">
              <legend className="font-semibold">{english ? "Choose individual messages" : "Обери окремі повідомлення"}</legend>
              <p role="status" className="text-stone-600">
                {english ? `Selected ${selectedCount} of ${allCount}. Nothing is selected automatically.` : `Вибрано ${selectedCount} з ${allCount}. Нічого не вибирається автоматично.`}
              </p>
              <p className="text-stone-600">{english ? "Short excerpts from the message source; review the full preview before copying." : "Короткі уривки з джерела повідомлень; перевір повний перегляд перед копіюванням."}</p>
              <div className="max-h-40 space-y-1 overflow-y-auto rounded border border-stone-200 bg-white p-1">
                {available.map((message, index) => {
                  const title = message.sender === "user"
                    ? (english ? "Learner" : "Учень")
                    : (english ? "Mentor" : "Наставник");
                  const excerpt = message.content.replace(/\s+/g, " ").trim().slice(0, 120);
                  return <label key={message.id ?? index} className="flex items-start gap-2 rounded p-2 hover:bg-stone-50">
                    <input
                      type="checkbox"
                      checked={selection.includes(message)}
                      onChange={event => {
                        const checked = event.target.checked;
                        setSelection(current => checked
                          ? [...current, message]
                          : current.filter(candidate => candidate !== message));
                        invalidatePreview();
                      }}
                      className="mt-0.5 shrink-0"
                    />
                    <span className="min-w-0 space-y-0.5">
                      <span className="block font-semibold">{index + 1}. {title}</span>
                      <span className="block break-words font-normal text-stone-600">{excerpt}{message.content.length > 120 ? "…" : ""}</span>
                    </span>
                  </label>;
                })}
              </div>
            </fieldset>
            <label className="block font-semibold">
              {english ? "My next question or action (optional)" : "Моє наступне запитання чи дія (необов’язково)"}
              <textarea
                rows={2}
                maxLength={500}
                value={nextAction}
                onChange={event => {
                  setNextAction(event.target.value);
                  invalidatePreview();
                }}
                placeholder={english ? "e.g. Verify the edge case before accepting the fix" : "Напр., перевірити граничний випадок перед прийняттям виправлення"}
                className="mt-1 block w-full rounded border border-stone-300 bg-white p-2 font-normal"
              />
            </label>
          </div>}
          <button type="button" disabled={!scope || (scope === "selected" && !selectedCount)} onClick={() => {
            copyVersion.current++;
            if (scope) setPreview(buildConversationMarkdown(messages, scope, english, selection, nextAction));
            setStatus(null);
          }} className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
            {english ? "Prepare preview" : "Підготувати перегляд"}
          </button>
          {preview !== null && <>
            <label className="block font-semibold">
              {english ? "Editable Markdown preview" : "Редагований перегляд Markdown"}
              <textarea rows={7} value={preview} onChange={event => {
                copyVersion.current++;
                setPreview(event.target.value);
                setStatus(null);
              }} className="mt-1 block w-full rounded border border-stone-300 p-2 font-mono font-normal" />
            </label>
            <button type="button" disabled={!preview.trim()} onClick={() => void copyPreview()} className="rounded border border-stone-300 px-3 py-1.5 font-semibold disabled:opacity-50">
              {english ? "Copy Markdown" : "Копіювати Markdown"}
            </button>
            {status && <p role="status">{status === "copied"
              ? (english ? "Copied to your clipboard, not shared." : "Скопійовано до буфера обміну, не поширено.")
              : (english ? "Clipboard unavailable. Select and copy the preview manually." : "Буфер обміну недоступний. Виділи й скопіюй текст вручну.")}</p>}
          </>}
        </>}
      </div>
    </details>
  );
}
