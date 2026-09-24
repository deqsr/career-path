"use client";

import * as React from "react";
import { Sidebar } from "./Sidebar";
import { TopBar } from "./TopBar";
import { useAuthStore, useMentorStore } from "@/lib/store";
import { useRouter, usePathname } from "next/navigation";
import { Loader2 } from "lucide-react";

export function PlatformLayout({ children }: { children: React.ReactNode }) {
  const [sidebarOpen, setSidebarOpen] = React.useState(false);
  const [hydrated, setHydrated] = React.useState(false);
  const { isAuthenticated, hydrate: hydrateAuth } = useAuthStore();
  const { hydrate: hydrateMentor } = useMentorStore();
  const router = useRouter();
  const pathname = usePathname();

  React.useEffect(() => {
    hydrateAuth();
    hydrateMentor();
    setHydrated(true);
  }, [hydrateAuth, hydrateMentor]);

  React.useEffect(() => {
    if (hydrated && !isAuthenticated) {
      router.push("/login");
    }
  }, [hydrated, isAuthenticated, router]);

  if (!hydrated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-stone-50" suppressHydrationWarning>
        <Loader2 className="h-8 w-8 animate-spin text-indigo-600" />
      </div>
    );
  }

  if (!isAuthenticated) {
    return null; // Will redirect
  }

  return (
    <div className="min-h-screen bg-stone-50" suppressHydrationWarning>
      <Sidebar isOpen={sidebarOpen} onClose={() => setSidebarOpen(false)} />
      
      <div className="lg:pl-64 flex flex-col min-h-screen">
        <TopBar onMenuClick={() => setSidebarOpen(true)} />
        <main className="flex-1">
          <div className="mx-auto max-w-7xl p-4 sm:p-6 lg:p-8">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
