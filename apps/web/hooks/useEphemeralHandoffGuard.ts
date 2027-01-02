"use client";

import { useLayoutEffect } from "react";
import { useTranslation } from "@/lib/i18n";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { installNoteNavigationGuard } from "@/components/notes/noteNavigationGuard";

/** Blank forms and an exactly unchanged authored example are not user drafts. */
export function hasEphemeralHandoffData(values: readonly string[], example: readonly string[] | null = null): boolean {
  if (!values.some(value => value.trim())) return false;
  return !example || values.length !== example.length || values.some((value, index) => value !== example[index]);
}

export function useEphemeralHandoffGuard(dirty: boolean): void {
  const { locale } = useTranslation();
  const epoch = useAuthStore(state => state.sessionEpoch);
  useLayoutEffect(() => {
    if (!dirty) return;
    return installNoteNavigationGuard(
      () => isCurrentAuthSession(epoch),
      () => window.confirm(locale === "en"
        ? "This handoff exists only in this tab and is not saved. Leave and discard it? Select Cancel to stay and copy your work."
        : "Ця передача існує лише в цій вкладці й не збережена. Залишити та відкинути її? Натисніть «Скасувати», щоб залишитися й скопіювати роботу."),
    );
  }, [dirty, epoch, locale]);
}
