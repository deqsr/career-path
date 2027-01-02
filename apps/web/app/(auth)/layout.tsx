import * as React from "react";
import { LanguageSelector } from "@/components/ui/LanguageSelector";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="min-h-dvh bg-stone-50 flex items-center justify-center p-3 sm:p-4">
      <div className="w-full min-w-0 max-w-md space-y-5 bg-white p-4 rounded-2xl shadow-sm border border-stone-200 sm:space-y-8 sm:p-8">
        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl">
            CP
          </div>
        </div>
        <LanguageSelector />
        {children}
      </div>
    </main>
  );
}
