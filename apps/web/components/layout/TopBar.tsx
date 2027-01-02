"use client";

import * as React from "react";
import { usePathname } from "next/navigation";
import { Menu } from "lucide-react";
import { DISCOVERY_ITEMS } from "./navigationDiscovery";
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
  const { t, locale } = useTranslation();
  
  // Basic breadcrumb generation
  const getTitle = () => {
    if (PATH_TITLES[pathname]) return t(PATH_TITLES[pathname]);
    const discovered = DISCOVERY_ITEMS.find(item => pathname === item.href || pathname.startsWith(item.href + "/"));
    if (discovered) return discovered[locale];
    if (pathname.startsWith("/modules/")) return t("nav.module");
    if (pathname.startsWith("/lessons/")) return t("nav.lesson");
    if (pathname.startsWith("/tasks/")) return t("nav.task");
    return t("nav.platform");
  };

  return (
    <header className="sticky top-0 z-30 flex h-16 shrink-0 items-center gap-3 border-b border-border bg-surface-raised px-4 sm:px-6 lg:px-8">
      <button
        type="button"
        id="platform-menu-trigger"
        aria-controls="platform-sidebar"
        aria-expanded={menuOpen}
        className="-ml-1 inline-flex min-h-11 min-w-11 items-center justify-center rounded-md text-text-primary hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-primary-focus lg:hidden"
        onClick={onMenuClick}
      >
        <span className="sr-only">{t("nav.openMenu")}</span>
        <Menu className="h-6 w-6" aria-hidden="true" />
      </button>

      <nav aria-label={locale === "en" ? "Current location" : "Поточне розташування"} className="flex min-w-0 flex-1 items-center gap-2.5">
        <span className="hidden text-sm text-text-muted sm:inline">{locale === "en" ? "Workspace" : "Робочий простір"}</span>
        <span aria-hidden="true" className="hidden text-text-muted sm:inline">/</span>
        <span aria-current="page" className="min-w-0 text-sm font-semibold leading-tight text-text-primary [overflow-wrap:anywhere] sm:text-base">{getTitle()}</span>
      </nav>
    </header>
  );
}
