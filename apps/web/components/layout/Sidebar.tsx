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
  onClose: () => void;
}

export function Sidebar({ isOpen, onClose }: SidebarProps) {
  const pathname = usePathname();
  const { t } = useTranslation();
  const router = useRouter();
  const { email, clearAuth } = useAuthStore();
  const [xp, setXp] = React.useState<XPProfile | null>(null);
  const [query, setQuery] = React.useState("");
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
      {isOpen && (
        <div
          className="fixed inset-0 z-40 bg-stone-900/50 backdrop-blur-sm lg:hidden"
          onClick={onClose}
        />
      )}

      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-white border-r border-stone-200 transition-transform duration-300 ease-in-out lg:translate-x-0",
          isOpen ? "translate-x-0" : "-translate-x-full"
        )}
      >
        <div className="flex h-16 shrink-0 items-center justify-between px-6 border-b border-stone-100">
          <Link href="/dashboard" className="flex items-center gap-2" onClick={onClose}>
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white font-bold">
              CP
            </div>
            <span className="font-semibold text-lg tracking-tight">career/path</span>
          </Link>
          <button className="lg:hidden" onClick={onClose} aria-label={t("nav.closeMenu")}>
            <X className="w-5 h-5 text-stone-500" />
          </button>
        </div>

        <div className="shrink-0 px-3 pt-3">
          <label htmlFor="nav-quick-search" className="sr-only">{t("nav.search")}</label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-stone-400" aria-hidden="true" />
            <input id="nav-quick-search" type="search" autoComplete="off" value={query}
              placeholder={t("nav.search")} aria-controls="platform-nav-links"
              onChange={event => setQuery(event.target.value)}
              onKeyDown={event => {
                if (event.key === "Escape" && query) { event.preventDefault(); setQuery(""); }
                if (event.key === "Enter" && filteredItems.length === 1) {
                  event.preventDefault();
                  selectRoute();
                  router.push(filteredItems[0].href);
                }
              }}
              className="min-h-10 w-full rounded-lg border border-stone-200 bg-stone-50 py-2 pl-8 pr-2 text-sm focus-visible:outline-2 focus-visible:outline-indigo-600"
            />
          </div>
          <p role="status" className="mt-1 min-h-4 text-xs text-stone-500">{query.trim() ? `${t("nav.matches")} ${filteredItems.length}` : ""}</p>
        </div>
        <nav id="platform-nav-links" aria-label={t("nav.platform")} className="flex-1 overflow-y-auto py-3 px-3 space-y-1">
          {filteredItems.length === 0 && <div className="rounded-lg border border-dashed border-stone-200 p-3 text-sm text-stone-600">
            <p>{t("nav.noMatches")}</p>
            <button type="button" className="mt-2 text-indigo-700 font-semibold underline" onClick={() => setQuery("")}>{t("nav.clearSearch")}</button>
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
                  "flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors relative",
                  isActive
                    ? "bg-emerald-50 text-emerald-900"
                    : "text-stone-600 hover:bg-stone-50 hover:text-stone-900"
                )}
              >
                {isActive && (
                  <div className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-5 bg-emerald-500 rounded-r-full" />
                )}
                <item.icon className={cn("w-5 h-5", isActive ? "text-emerald-600" : "text-stone-400")} />
                {t(item.label)}
              </Link>
            );
          })}
        </nav>

        <div className="p-4 border-t border-stone-100">
          <div className="flex flex-col gap-3">
            {xp && (
              <div className="flex items-center justify-between px-2.5 py-1.5 bg-amber-50/80 rounded-xl border border-amber-200/60 text-xs">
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
              onClick={handleLogout}
              className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-medium text-stone-600 hover:bg-rose-50 hover:text-rose-600 transition-colors w-full"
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
