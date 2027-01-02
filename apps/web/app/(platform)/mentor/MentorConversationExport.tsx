"use client";

import * as React from "react";
import { buildConversationMarkdown, selectConversationMessages, type ConversationExportScope, type ExportableMentorMessage } from "./conversationExport";

export function MentorConversationExport({ messages, english }: {
  messages: readonly ExportableMentorMessage[];
  english: boolean;
}) {
  const [scope, setScope] = React.useState<ConversationExportScope | "">("");
  const [preview, setPreview] = React.useState<string | null>(null);
  const [status, setStatus] = React.useState<"copied" | "unavailable" | null>(null);
  const allCount = selectConversationMessages(messages, "all").length;
  const latestCount = selectConversationMessages(messages, "latest").length;

  async function copyPreview() {
    if (!preview?.trim()) return;
    try {
      await navigator.clipboard.writeText(preview);
      setStatus("copied");
    } catch {
      setStatus("unavailable");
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
                  setScope(next === "latest" || next === "all" ? next : "");
                  setPreview(null);
                  setStatus(null);
                }}
                className="mt-1 block w-full rounded border border-stone-300 bg-white p-2 font-normal"
              >
                <option value="">{english ? "Choose messages…" : "Обери повідомлення…"}</option>
                <option value="latest" disabled={!latestCount}>
                  {english ? "Latest question and subsequent replies" : "Останнє запитання й наступні відповіді"} ({latestCount})
                </option>
                <option value="all">{english ? "All loaded messages" : "Усі завантажені повідомлення"} ({allCount})</option>
              </select>
            </label>
            <button type="button" disabled={!scope} onClick={() => {
              if (scope) setPreview(buildConversationMarkdown(messages, scope, english));
              setStatus(null);
            }} className="rounded-lg bg-indigo-600 px-3 py-2 font-semibold text-white hover:bg-indigo-700 disabled:opacity-50">
              {english ? "Prepare preview" : "Підготувати перегляд"}
            </button>
          </div>
          {preview !== null && <>
            <label className="block font-semibold">
              {english ? "Editable Markdown preview" : "Редагований перегляд Markdown"}
              <textarea rows={7} value={preview} onChange={event => {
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
