import * as React from "react";
import { PublicAuthContext, PublicEditorialHeader } from "../PublicEditorialChrome";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-dvh bg-surface text-text-primary">
      <PublicEditorialHeader auth />
      <main className="mx-auto grid min-w-0 w-full max-w-[1120px] items-start gap-10 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-[minmax(0,1fr)_minmax(0,448px)] lg:gap-16 lg:pt-24">
        <PublicAuthContext />
        <div className="mx-auto w-full min-w-0 max-w-[448px] rounded-[8px] border border-border bg-surface-raised px-5 py-6 sm:px-8 sm:py-8 lg:mx-0">
          {children}
        </div>
      </main>
    </div>
  );
}
