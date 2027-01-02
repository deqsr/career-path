"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Menu, Bell } from "lucide-react";
import { useTranslation } from "@/lib/i18n";
import type { MessageKey } from "@/lib/i18n/messages";

export interface TopBarProps {
  onMenuClick: () => void;
  menuOpen?: boolean;
}

const PATH_TITLES: Record<string, MessageKey> = {
  "/dashboard": "nav.dashboard",
  "/profile": "nav.profile",
  "/current": "nav.current",
  "/reinforcement": "nav.reinforcement",
  "/roadmap": "nav.roadmap",
  "/reviews": "nav.reviews",
  "/notes": "nav.notes",
  "/mentor": "nav.mentor",
  "/ai-workbench": "nav.aiWorkbench",
  "/debugging-lab": "nav.debuggingLab",
  "/interviews": "nav.interviews",
  "/settings": "nav.settings",
};

export function TopBar({ onMenuClick, menuOpen = false }: TopBarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
  
  // Basic breadcrumb generation
  const getTitle = () => {
    if (PATH_TITLES[pathname]) return t(PATH_TITLES[pathname]);
    if (pathname.startsWith("/modules/")) return t("nav.module");
    if (pathname.startsWith("/lessons/")) return t("nav.lesson");
    if (pathname.startsWith("/tasks/")) return t("nav.task");
    return t("nav.platform");
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-x-4 border-b border-stone-200 bg-white px-4 shadow-sm sm:gap-x-6 sm:px-6 lg:px-8">
      <button
        type="button"
        id="platform-menu-trigger"
        aria-controls="platform-sidebar"
        aria-expanded={menuOpen}
        className="-m-2.5 min-h-11 min-w-11 p-2.5 text-stone-700 rounded-md focus-visible:ring-2 focus-visible:ring-indigo-500 lg:hidden"
        onClick={onMenuClick}
      >
        <span className="sr-only">{t("nav.openMenu")}</span>
        <Menu className="h-6 w-6" aria-hidden="true" />
      </button>

      {/* Separator */}
      <div className="h-6 w-px bg-stone-200 lg:hidden" aria-hidden="true" />

      <div className="flex min-w-0 flex-1 gap-x-2 sm:gap-x-4 self-stretch lg:gap-x-6">
        <div className="flex min-w-0 flex-1 items-center">
          <h1 className="min-w-0 [overflow-wrap:anywhere] text-base sm:text-xl font-semibold leading-tight text-stone-900">{getTitle()}</h1>
        </div>
        <div className="flex shrink-0 items-center gap-x-4 lg:gap-x-6">
          <button type="button" className="-m-2.5 p-2.5 text-stone-400 hover:text-stone-500">
            <span className="sr-only">{t("nav.notifications")}</span>
            <Bell className="h-6 w-6" aria-hidden="true" />
          </button>
        </div>
      </div>
    </header>
  );
}
