"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Compass, Map as MapIcon, RotateCcw, StickyNote, Bot, Briefcase, Settings, LogOut, X, Target, GraduationCap, Code2, Bug, Search } from "lucide-react";
import { isCurrentAuthSession, useAuthStore } from "@/lib/store";
import { cn } from "@/components/ui/Button";
import { registerOverlay } from "@/components/ui/overlayStack";
import { api } from "@/lib/api";
import { XPProfile } from "@/lib/types";
import { useTranslation } from "@/lib/i18n";
import { discoverNavigation, matchesNavSearch } from "./navigationDiscovery";

const NAV_ITEMS = [
  { href: "/dashboard", label: "nav.dashboard", icon: LayoutDashboard, group: "learn" },
  { href: "/current", label: "nav.current", icon: Compass, group: "learn" },
  { href: "/roadmap", label: "nav.roadmap", icon: MapIcon, group: "learn" },
  { href: "/reviews", label: "nav.reviews", icon: RotateCcw, group: "learn" },
  { href: "/reinforcement", label: "nav.reinforcement", icon: Target, group: "learn" },
  { href: "/notes", label: "nav.notes", icon: StickyNote, group: "learn" },
  { href: "/ai-workbench", label: "nav.aiWorkbench", icon: Code2, group: "practice" },
  { href: "/mentor", label: "nav.mentor", icon: Bot, group: "practice" },
  { href: "/debugging-lab", label: "nav.debuggingLab", icon: Bug, group: "practice" },
  { href: "/interviews", label: "nav.interviews", icon: Briefcase, group: "career" },
  { href: "/profile", label: "nav.profile", icon: GraduationCap, group: "career" },
  { href: "/settings", label: "nav.settings", icon: Settings, group: "career" },
] as const;

const GROUP_LABELS = {
  learn: { en: "Study", uk: "Навчання" },
  practice: { en: "AI practice", uk: "Практика з AI" },
  career: { en: "Career & account", uk: "Кар’єра й акаунт" },
  more: { en: "More learning tools", uk: "Більше інструментів навчання" },
} as const;

export interface SidebarProps {
  isOpen: boolean;
  isDesktop: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, isDesktop, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { t, locale } = useTranslation();
  const router = useRouter();
  const { email, clearAuth, sessionEpoch } = useAuthStore();
  const [xpReceipt, setXpReceipt] = React.useState<{ epoch: number; profile: XPProfile } | null>(null);
  const xp = xpReceipt?.epoch === sessionEpoch ? xpReceipt.profile : null;
  const [query, setQuery] = React.useState("");
  const overlayRoot = React.useRef<HTMLDivElement>(null);
  const sidebarRef = React.useRef<HTMLElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const navRef = React.useRef<HTMLElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const mobileOpen = !isDesktop && isOpen;
  const hidden = !isDesktop && !isOpen;
  React.useEffect(() => {
    if (!mobileOpen || !overlayRoot.current || !sidebarRef.current) return;
    return registerOverlay({ root: overlayRoot.current, panel: sidebarRef.current, onEscape: onClose,
      initialFocus: () => closeRef.current });
  }, [mobileOpen, onClose]);
  const clearSearch = () => { setQuery(""); searchRef.current?.focus(); };
  const filteredItems = [
    ...NAV_ITEMS.filter(item => matchesNavSearch(query, t(item.label), item.href)).map(item => ({ ...item, label: t(item.label) })),
    ...discoverNavigation(query, pathname, locale).map(item => ({ href: item.href, label: item[locale], icon: null, group: "more" as const })),
  ];
  const selectRoute = () => { setQuery(""); onClose(); };

  // Keep the active destination visible without moving the page or keyboard focus.
  React.useEffect(() => {
    if (hidden || query.trim()) return;
    const nav = navRef.current;
    const active = nav?.querySelector<HTMLElement>("[aria-current]");
    if (!nav || !active) return;
    const area = nav.getBoundingClientRect();
    const row = active.getBoundingClientRect();
    if (row.top < area.top) nav.scrollTop += row.top - area.top;
    else if (row.bottom > area.bottom) nav.scrollTop += row.bottom - area.bottom;
  }, [hidden, pathname, query]);

  React.useEffect(() => {
    if (!isCurrentAuthSession(sessionEpoch) || navigator.onLine === false) return;
    let active = true;
    api.xpProfile().then(profile => {
      if (active && isCurrentAuthSession(sessionEpoch) && navigator.onLine !== false) {
        setXpReceipt({ epoch: sessionEpoch, profile });
      }
    }).catch(() => null);
    return () => { active = false; };
  }, [pathname, sessionEpoch]);

  const handleLogout = () => {
    clearAuth();
    router.push("/login");
  };



  return (
    <div ref={overlayRoot}>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div aria-hidden="true"
          className="fixed inset-0 z-40 bg-stone-950/45 lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        ref={sidebarRef}
        tabIndex={-1}
        id="platform-sidebar"
        inert={hidden}
        aria-hidden={hidden || undefined}
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen || undefined}
        aria-label={mobileOpen ? t("nav.platform") : undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-72 max-w-[calc(100%_-_1rem)] min-w-0 flex-col border-r border-border bg-surface-raised motion-safe:transition-transform duration-200 ease-out lg:w-64 lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 border-b border-border px-4">
          <Link href="/dashboard" className="flex min-h-11 min-w-0 items-center gap-2.5 rounded-md focus-visible:ring-2 focus-visible:ring-primary-focus" onClick={selectRoute}>
            <span aria-hidden="true" className="flex size-9 shrink-0 items-center justify-center rounded-md bg-primary text-sm font-bold tracking-tight text-white">CP</span>
            <span className="min-w-0 [overflow-wrap:anywhere]">
              <span className="block text-lg font-bold leading-none tracking-[-0.035em] text-text-primary">career/path</span>
              <span className="mt-1 block text-xs leading-none text-text-muted">Python Backend</span>
            </span>
          </Link>
          <button ref={closeRef} type="button" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-text-secondary hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-primary-focus lg:hidden" onClick={onClose} aria-label={t("nav.closeMenu")}>
            <X className="size-5" aria-hidden="true" />
          </button>
        </div>

        <div className="shrink-0 px-3 pt-3 pb-1">
          <label htmlFor="nav-quick-search" className="sr-only">{t("nav.search")}</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden="true" />
            <input ref={searchRef} id="nav-quick-search" type="search" autoComplete="off" value={query}
              placeholder={t("nav.search")} aria-controls="platform-nav-links"
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Escape" && query) { event.preventDefault(); event.stopPropagation(); clearSearch(); }
                if (event.key === "Enter" && filteredItems.length === 1) {
                  event.preventDefault();
                  // Activate the real same-tab anchor so route guards see the click.
                  navRef.current?.querySelector<HTMLAnchorElement>("a[href]")?.click();
                }
              }}
              className="min-h-11 w-full min-w-0 max-w-full rounded-md border border-control-border bg-surface py-2 pl-8 pr-11 text-sm text-text-primary placeholder:text-text-muted [&::-webkit-search-cancel-button]:appearance-none focus-visible:outline-2 focus-visible:outline-primary-focus"
            />
            {query && <button type="button" aria-label={t("nav.clearSearch")} title={t("nav.clearSearch")} onClick={clearSearch} className="absolute inset-y-0 right-0 inline-flex min-w-11 items-center justify-center rounded-md text-text-secondary hover:bg-surface-alt focus-visible:ring-2 focus-visible:ring-primary-focus"><X className="size-4" aria-hidden="true" /></button>}
          </div>
          <p role="status" aria-atomic="true" className="empty:hidden mt-2 text-xs text-text-muted">{query.trim() ? `${t("nav.matches")} ${filteredItems.length}` : ""}</p>
        </div>
        <nav ref={navRef} id="platform-nav-links" aria-label={t("nav.platform")} className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-3">
          {filteredItems.length === 0 && <div className="mt-3 rounded-md border border-dashed border-border-strong p-3 text-sm text-text-secondary">
            <p>{t("nav.noMatches")}</p>
          </div>}
          {filteredItems.map((item, index) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            const isCurriculumParent = item.href === "/roadmap" && ["/modules/", "/lessons/", "/tasks/"].some(prefix => pathname.startsWith(prefix));
            const selected = isActive || isCurriculumParent;
            const Icon = item.icon;
            return <React.Fragment key={item.href}>
              {item.group !== filteredItems[index - 1]?.group && <p className={cn("mx-2 mb-1 px-2 text-xs font-semibold tracking-wide text-text-muted", index === 0 ? "pt-3" : "mt-3 border-t border-border pt-3")}>
                {GROUP_LABELS[item.group][locale]}
              </p>}
              <Link
                href={item.href}
                prefetch={false}
                onClick={event => { if (!event.defaultPrevented) selectRoute(); }}
                aria-current={isActive ? "page" : isCurriculumParent ? "location" : undefined}
                className={cn(
                  "relative flex min-h-11 min-w-0 items-center gap-2.5 rounded-md px-3 py-2 text-sm transition-colors focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-focus",
                  selected ? "bg-primary-soft font-semibold text-primary-ink" : "font-medium text-text-secondary hover:bg-surface-alt hover:text-text-primary"
                )}
              >
                {selected && <span aria-hidden="true" className="absolute inset-y-2 left-0 w-[3px] rounded-r-sm bg-primary" />}
                {Icon ? <Icon aria-hidden="true" className={cn("size-[17px] shrink-0", selected ? "text-primary" : "text-text-muted")} /> : <span aria-hidden="true" className="w-[17px] shrink-0" />}
                <span className="min-w-0 [overflow-wrap:anywhere]">{item.label}</span>
              </Link>
            </React.Fragment>;
          })}
        </nav>

        <div className="shrink-0 border-t border-border px-3 py-2">
          {xp && <div className="flex items-center justify-between gap-2 border-b border-border px-2 py-2 text-xs tabular-nums">
            <span className="font-medium text-text-secondary">{t("nav.level")} <strong className="font-semibold text-text-primary">{xp.level}</strong></span>
            <span className="font-semibold text-text-primary">{xp.xp} <span className="font-medium text-text-muted">XP</span></span>
          </div>}
          <p className="truncate px-2 pt-2 text-xs text-text-muted" title={email || undefined}>{email || t("nav.user")}</p>
          <button
            type="button" onClick={handleLogout}
            className="flex min-h-11 w-full items-center gap-2.5 rounded-md px-2 py-2 text-sm font-medium text-text-secondary transition-colors hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-primary-focus"
          >
            <LogOut className="size-4" aria-hidden="true" />
            {t("nav.logout")}
          </button>
        </div>

      </aside>
    </div>
  );
}
