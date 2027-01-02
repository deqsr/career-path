"use client";

import * as React from "react";
import { cn } from "./Button";

export interface Tab {
  id: string;
  label: string;
}

export interface TabsProps {
  tabs: Tab[];
  activeId: string;
  onChange: (id: string) => void;
  className?: string;
}

export function Tabs({ tabs, activeId, onChange, className }: TabsProps) {
  return (
    <div className={cn("flex min-w-0 flex-wrap gap-1 border-b border-border", className)}>
      {tabs.map((tab) => {
        const isActive = activeId === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            aria-pressed={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "relative min-h-11 px-4 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-primary-focus",
              isActive ? "font-semibold text-primary-ink" : "text-text-muted hover:text-text-primary"
            )}
          >
            {tab.label}
            {isActive && (
              <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-primary rounded-t-sm" />
            )}
          </button>
        );
      })}
    </div>
  );
}
