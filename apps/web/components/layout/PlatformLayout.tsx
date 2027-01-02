"use client";

import * as React from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { subscribeAuthStorageChanges, useAuthStore, useMentorStore } from "@/lib/store";
import { useRouter } from "next/navigation";
import { useTranslation } from "@/lib/i18n";
import { Loader2 } from "lucide-react";

const desktopQuery = "(min-width: 64rem)";
const subscribeDesktop = (onChange: () => void) => {
  const media = window.matchMedia(desktopQuery);
  media.addEventListener("change", onChange);
  return () => media.removeEventListener("change", onChange);
};
const getDesktop = () => window.matchMedia(desktopQuery).matches;
const getServerDesktop = () => false;

export function PlatformLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const desktop = React.useSyncExternalStore(subscribeDesktop, getDesktop, getServerDesktop);
  const mobileMenuOpen = sidebarOpen && !desktop;
  const closeMenu = React.useCallback(() => setSidebarOpen(false), []);
  React.useEffect(() => { if (desktop) setSidebarOpen(false); }, [desktop]);
  const [hydrated, setHydrated] = React.useState(false);
  const { isAuthenticated, sessionEpoch, hydrate: hydrateAuth } = useAuthStore();
  const { hydrate: hydrateMentor } = useMentorStore();
  const router = useRouter();
  const { locale } = useTranslation();

  React.useEffect(() => {
    hydrateAuth();
    hydrateMentor();
    setHydrated(true);
    return subscribeAuthStorageChanges();
  }, [hydrateAuth, hydrateMentor]);

  // Close any open mobile control on a real session change. Offline changes
  // alone do not affect the epoch or remount private workspaces.
  React.useEffect(() => setSidebarOpen(false), [sessionEpoch]);

  React.useEffect(() => {
    if (hydrated && !isAuthenticated) {
      router.push("/login");
    }
  }, [hydrated, isAuthenticated, router]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-surface" suppressHydrationWarning>
        <Loader2 className="h-8 w-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect
  }

  return (
    <div key={sessionEpoch} className="min-h-screen bg-surface" suppressHydrationWarning>
      <a href="#platform-main" className="sr-only focus:not-sr-only focus:fixed focus:z-[60] focus:top-2 focus:left-2 focus:rounded-md focus:bg-surface-raised focus:px-4 focus:py-3 focus:font-semibold focus:text-primary-ink focus:ring-2 focus:ring-primary-focus" onClick={() => document.getElementById("platform-main")?.focus()}>
        {locale === "en" ? "Skip to main content" : "Перейти до основного вмісту"}
      </a>
      <Sidebar isOpen={mobileMenuOpen} isDesktop={desktop} onClose={closeMenu} />
      
      <div className="lg:pl-64 flex min-w-0 flex-col min-h-screen">
        <TopBar menuOpen={mobileMenuOpen} onMenuClick={() => setSidebarOpen(true)} />
        <main id="platform-main" tabIndex={-1} className="flex-1 scroll-mt-16 focus:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary-focus">
          <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
