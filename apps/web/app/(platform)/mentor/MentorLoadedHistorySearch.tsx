"use client";

import * as React from "react";

export type LoadedHistorySearch = {
  query: string;
  matches: string[];
  activeId: string | null;
};

export const emptyLoadedHistorySearch: LoadedHistorySearch = {
  query: "", matches: [], activeId: null,
};

// Search rendered message text, not Markdown destinations, model metadata,
// the unsent composer, retrieved course context, or provider settings.
export function findLoadedTextMatches(container: HTMLElement | null, query: string): string[] {
  const normalize = (value: string) => value.normalize("NFC").replace(/\s+/g, " ").trim().toLowerCase();
  const needle = normalize(query);
  if (!needle || !container) return [];
  return Array.from(container.querySelectorAll<HTMLElement>("[data-mentor-search-body]"))
    .filter(body => body.dataset.mentorSearchBody && normalize(body.innerText).includes(needle))
    .map(body => body.dataset.mentorSearchBody!);
}

export function nextLoadedMatch(search: LoadedHistorySearch, direction: -1 | 1): string | null {
  const { matches, activeId } = search;
  if (!matches.length) return null;
  const index = activeId ? matches.indexOf(activeId) : -1;
  const target = index < 0
    ? (direction === 1 ? 0 : matches.length - 1)
    : (index + direction + matches.length) % matches.length;
  return matches[target];
}

export function MentorLoadedHistorySearch({ search, english, onQuery, onNavigate, onClose }: {
  search: LoadedHistorySearch;
  english: boolean;
  onQuery: (query: string) => void;
  onNavigate: (direction: -1 | 1) => void;
  onClose: () => void;
}) {
  const input = React.useRef<HTMLInputElement>(null);
  React.useEffect(() => { input.current?.focus(); }, []);
  const { query, matches, activeId } = search;
  const count = matches.length;
  const position = activeId ? matches.indexOf(activeId) + 1 : 0;
  const control = "rounded-md border border-stone-300 bg-white px-2.5 py-1.5 font-semibold hover:bg-stone-50 disabled:opacity-50";

  return (
    <div role="search" aria-label={english ? "Find in loaded mentor messages" : "Пошук у завантажених повідомленнях наставника"} className="mt-2 shrink-0 space-y-2 rounded-lg border border-stone-200 bg-white p-2.5 text-xs text-stone-700">
      <label className="block font-semibold">
        {english ? "Search message text" : "Пошук у тексті повідомлень"}
        <input
          ref={input}
          type="search"
          value={query}
          maxLength={200}
          autoComplete="off"
          spellCheck={false}
          placeholder={english ? "e.g. transaction or TypeError" : "Напр., транзакція або TypeError"}
          onChange={event => onQuery(event.target.value)}
          onKeyDown={event => {
            if (event.key === "Enter" && !event.nativeEvent.isComposing) {
              event.preventDefault();
              onNavigate(event.shiftKey ? -1 : 1);
            } else if (event.key === "Escape") {
              event.preventDefault();
              onClose();
            }
          }}
          className="mt-1 block w-full rounded-md border border-stone-300 px-2.5 py-1.5 text-sm font-normal focus:border-indigo-500"
        />
      </label>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p role="status" className="text-stone-600">
          {!query.trim()
            ? (english ? "Loaded message text only; no network search." : "Лише завантажений текст; без пошуку в мережі.")
            : position
              ? (english ? `Match ${position} of ${count} messages` : `Збіг ${position} із ${count} повідомлень`)
              : (english ? `Matching messages: ${count}` : `Повідомлень зі збігом: ${count}`)}
        </p>
        <div className="flex flex-wrap gap-1.5">
          <button type="button" className={control} disabled={!count} onClick={() => onNavigate(-1)}>
            {english ? "Previous" : "Попереднє"}
          </button>
          <button type="button" className={control} disabled={!count} onClick={() => onNavigate(1)}>
            {english ? "Next" : "Наступне"}
          </button>
          <button type="button" className={control} onClick={onClose}>
            {english ? "Close search" : "Закрити пошук"}
          </button>
        </div>
      </div>
    </div>
  );
}
