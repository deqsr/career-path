"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, Compass, Map as MapIcon, RotateCcw, StickyNote, Bot, Briefcase, Settings, LogOut, X, Sparkles, Zap, GraduationCap, Code2, Bug, Search } from "lucide-react";
import { useAuthStore } from "@/lib/store";
import { cn } from "@/components/ui/Button";
import { api } from "@/lib/api";
import { XPProfile } from "@/lib/types";
import { useTranslation } from "@/lib/i18n";

const NAV_ITEMS = [
  { href: "/dashboard", label: "nav.dashboard", icon: LayoutDashboard },
  { href: "/profile", label: "nav.profile", icon: GraduationCap },
  { href: "/current", label: "nav.current", icon: Compass },
  { href: "/roadmap", label: "nav.roadmap", icon: MapIcon },
  { href: "/reviews", label: "nav.reviews", icon: RotateCcw },
  { href: "/reinforcement", label: "nav.reinforcement", icon: Sparkles },
  { href: "/notes", label: "nav.notes", icon: StickyNote },
  { href: "/mentor", label: "nav.mentor", icon: Bot },
  { href: "/ai-workbench", label: "nav.aiWorkbench", icon: Code2 },
  { href: "/debugging-lab", label: "nav.debuggingLab", icon: Bug },
  { href: "/interviews", label: "nav.interviews", icon: Briefcase },
  { href: "/settings", label: "nav.settings", icon: Settings },
] as const;


function normalizeNavSearch(value: string) {
  return value.toLocaleLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

function matchesNavSearch(query: string, label: string, href: string) {
  const tokens = normalizeNavSearch(query).split(" ").filter(Boolean);
  const searchable = normalizeNavSearch(label + " " + href);
  return tokens.every(token => searchable.includes(token));
}

export interface SidebarProps {
  isOpen: boolean;
  isDesktop: boolean;
  onClose: () => void;
}

export function Sidebar({ isOpen, isDesktop, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const router = useRouter();
  const { email, clearAuth } = useAuthStore();
  const [xp, setXp] = React.useState<XPProfile | null>(null);
  const [query, setQuery] = React.useState("");
  const sidebarRef = React.useRef<HTMLElement>(null);
  const searchRef = React.useRef<HTMLInputElement>(null);
  const closeRef = React.useRef<HTMLButtonElement>(null);
  const wasMobileOpen = React.useRef(false);
  const mobileOpen = !isDesktop && isOpen;
  const hidden = !isDesktop && !isOpen;
  React.useEffect(() => {
    if (!mobileOpen) {
      if (wasMobileOpen.current && !isDesktop) document.getElementById("platform-menu-trigger")?.focus();
      wasMobileOpen.current = false;
      return;
    }
    wasMobileOpen.current = true;
    closeRef.current?.focus({ preventScroll: true });
    const priorOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); onClose(); return; }
      if (event.key !== "Tab" || !sidebarRef.current) return;
      const controls = Array.from(sidebarRef.current.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), [tabindex="0"]')).filter(element => element.getClientRects().length > 0);
      const first = controls[0], last = controls[controls.length - 1];
      if (!first || !last) return;
      if (!sidebarRef.current.contains(document.activeElement)) { event.preventDefault(); (event.shiftKey ? last : first).focus(); }
      else if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKeyDown);
    return () => { document.removeEventListener("keydown", onKeyDown); document.body.style.overflow = priorOverflow; };
  }, [mobileOpen, isDesktop, onClose]);
  const clearSearch = () => { setQuery(""); searchRef.current?.focus(); };
  const filteredItems = NAV_ITEMS.filter(item => matchesNavSearch(query, t(item.label), item.href));
  const selectRoute = () => { setQuery(""); onClose(); };

  React.useEffect(() => {
    api.xpProfile().then(setXp).catch(() => null);
  }, [pathname]);

  const handleLogout = () => {
    clearAuth();
    router.push("/login");
  };



  return (
    <>
      {/* Mobile backdrop */}
      {mobileOpen && (
        <div aria-hidden="true"
          className="fixed inset-0 z-40 bg-stone-900/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        ref={sidebarRef}
        id="platform-sidebar"
        inert={hidden}
        aria-hidden={hidden || undefined}
        role={mobileOpen ? "dialog" : undefined}
        aria-modal={mobileOpen || undefined}
        aria-label={mobileOpen ? t("nav.platform") : undefined}
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 max-w-[calc(100%_-_1rem)] min-w-0 flex-col bg-white border-r border-stone-200 motion-safe:transition-transform duration-300 ease-in-out lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between gap-2 px-3 sm:px-6 border-b border-stone-100">
          <Link href="/dashboard" className="flex min-w-0 items-center gap-2 rounded-md focus-visible:ring-2 focus-visible:ring-indigo-500" onClick={selectRoute}>
            <div className="w-8 h-8 shrink-0 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">
              CP
            </div>
            <span className="min-w-0 [overflow-wrap:anywhere] font-semibold text-lg tracking-tight">career/path</span>
          </Link>
          <button ref={closeRef} type="button" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md focus-visible:ring-2 focus-visible:ring-indigo-500 lg:hidden" onClick={onClose} aria-label={t("nav.closeMenu")}>
            <X className="w-5 h-5 text-stone-500" />
          </button>
        </div>

        <div className="shrink-0 px-3 pt-3">
          <label htmlFor="nav-quick-search" className="sr-only">{t("nav.search")}</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
            <input ref={searchRef} id="nav-quick-search" type="search" autoComplete="off" value={query}
              placeholder={t("nav.search")} aria-controls="platform-nav-links"
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Escape" && query) { event.preventDefault(); event.stopPropagation(); clearSearch(); }
                if (event.key === "Enter" && filteredItems.length === 1) {
                  event.preventDefault();
                  selectRoute();
                  router.push(filteredItems[0].href);
                }
              }}
              className="min-h-11 w-full min-w-0 max-w-full rounded-lg border border-stone-200 bg-stone-50 py-2 pl-8 pr-10 text-sm [&::-webkit-search-cancel-button]:appearance-none focus-visible:outline-2 focus-visible:outline-indigo-600"
            />
            {query && <button type="button" aria-label={t("nav.clearSearch")} title={t("nav.clearSearch")} onClick={clearSearch} className="absolute inset-y-0 right-0 inline-flex min-w-10 items-center justify-center rounded-lg bg-stone-50 text-stone-600 focus-visible:ring-2 focus-visible:ring-indigo-500"><X className="size-4" aria-hidden="true" /></button>}
          </div>
          <p role="status" aria-atomic="true" className="mt-1 min-h-4 text-xs text-stone-500">{query.trim() ? `${t("nav.matches")} ${filteredItems.length}` : ""}</p>
        </div>
        <nav id="platform-nav-links" aria-label={t("nav.platform")} className="min-h-0 min-w-0 flex-1 overflow-y-auto overscroll-contain py-3 px-3 space-y-1">
          {filteredItems.length === 0 && <div className="rounded-lg border border-dashed border-stone-200 p-3 text-sm text-stone-600">
            <p>{t("nav.noMatches")}</p>
          </div>}
          {filteredItems.map((item) => {
            const isActive = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                prefetch={false}
                onClick={selectRoute}
                aria-current={isActive ? "page" : undefined}
                className={cn(
                  "flex min-h-11 min-w-0 items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors relative focus-visible:ring-2 focus-visible:ring-indigo-500 focus-visible:ring-inset",
                  isActive
                    ? "bg-emerald-50 text-emerald-900"
                    : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                )}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-emerald-500 rounded-r-full" />
                )}
                <item.icon aria-hidden="true" className={cn("w-5 h-5 shrink-0", isActive ? "text-emerald-600" : "text-stone-400")} />
                <span className="min-w-0 [overflow-wrap:anywhere]">{t(item.label)}</span>
              </Link>
            );
          })}
        </nav>

        <div className="shrink-0 p-3 border-t border-stone-100">
          <div className="flex flex-col gap-3">
            {xp && (
              <div className="flex flex-wrap items-center justify-between gap-1 px-2.5 py-1.5 bg-amber-50/80 rounded-xl border border-amber-200/60 text-xs">
                <div className="flex items-center gap-1.5 font-bold text-amber-900">
                  <span className="w-4 h-4 rounded bg-amber-500 text-white flex items-center justify-center text-[10px]">
                    {xp.level}
                  </span>
                  <span>{t("nav.level")} {xp.level}</span>
                </div>
                <span className="text-[11px] font-extrabold text-amber-700 flex items-center gap-0.5">
                  <Zap className="w-3 h-3 fill-amber-500 text-amber-500" />
                  {xp.xp} XP
                </span>
              </div>
            )}
            <div className="text-sm font-medium text-stone-900 truncate px-2">
              {email || t("nav.user")}
            </div>
            <button
              type="button" onClick={handleLogout}
              className="flex min-h-11 items-center gap-2 rounded-lg px-3 py-2 focus-visible:ring-2 focus-visible:ring-indigo-500 text-sm font-medium text-stone-600 hover:bg-rose-50 hover:text-rose-600 transition-colors w-full"
            >
              <LogOut className="w-4 h-4" />
              {t("nav.logout")}
            </button>
          </div>
        </div>

      </aside>
    </>
  );
}
