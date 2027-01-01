"use client";

import { useTranslation } from "@/lib/i18n";
import * as React from "react";
import { EMOJI_PALETTE } from "./NoteUtils";

interface NoteEmojiPickerProps {
  currentEmoji: string;
  onSelectEmoji: (emoji: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

export function NoteEmojiPicker({
  currentEmoji,
  onSelectEmoji,
  isOpen,
  onClose,
}: NoteEmojiPickerProps) {
  const { locale } = useTranslation();
  const t = (uk: string, en: string) => locale === "en" ? en : uk;
  const popoverRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (e.target instanceof Element && e.target.closest("[data-note-emoji-trigger]")) return;
      if (popoverRef.current && !popoverRef.current.contains(e.target as Node)) {
        onClose();
      }
    };
    const handleKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault(); onClose(); document.querySelector<HTMLElement>("[data-note-emoji-trigger]")?.focus();
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKey);
    return () => { document.removeEventListener("mousedown", handleClickOutside); document.removeEventListener("keydown", handleKey); };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div
      ref={popoverRef}
      role="group" aria-label={t("Оберіть іконку нотатки", "Choose a note icon")}
      className="absolute top-12 left-0 z-50 p-2.5 bg-white rounded-2xl shadow-xl border border-stone-200 animate-in fade-in zoom-in-95 duration-100 w-64 max-w-[calc(100vw-4rem)]"
    >
      <div className="text-[10px] font-bold uppercase tracking-wider text-stone-400 mb-2 px-1">
        {t("Оберіть іконку нотатки", "Choose a note icon")}
      </div>
      <div className="grid grid-cols-5 gap-1">
        {EMOJI_PALETTE.map((emoji) => (
          <button
            key={emoji}
            type="button"
            onClick={() => {
              onSelectEmoji(emoji);
              onClose();
              document.querySelector<HTMLElement>("[data-note-emoji-trigger]")?.focus();
            }}
            aria-pressed={emoji === currentEmoji}
            className={`min-h-11 min-w-0 text-lg p-1 rounded-xl focus-visible:ring-2 focus-visible:ring-indigo-500 rounded-xl transition-transform hover:scale-125 flex items-center justify-center cursor-pointer ${
              emoji === currentEmoji ? "bg-indigo-50 ring-2 ring-indigo-500" : "hover:bg-stone-100"
            }`}
          >
            {emoji}
          </button>
        ))}
      </div>
    </div>
  );
}
