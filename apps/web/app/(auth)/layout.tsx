import * as React from "react";
import { LanguageSelector } from "@/components/ui/LanguageSelector";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-stone-50 flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8 bg-white p-8 rounded-2xl shadow-sm border border-stone-200">
        <div className="flex justify-center">
          <div className="w-12 h-12 rounded-xl bg-indigo-600 flex items-center justify-center text-white font-bold text-xl">
            CP
          </div>
        </div>
        <LanguageSelector />
        {children}
      </div>
    </div>
  );
}
