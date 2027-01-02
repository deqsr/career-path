"use client";

import * as React from "react";
import { XPProfile } from "@/lib/types";
import { Zap } from "lucide-react";

interface XPBarProps {
  profile: XPProfile | null;
  compact?: boolean;
}

export function XPBar({ profile, compact = false }: XPBarProps) {
  if (!profile) return null;

  if (compact) {
    return (
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-surface-raised border border-border rounded-md text-xs">
        <div className="w-5 h-5 rounded-sm bg-amber-700 flex items-center justify-center text-white font-bold text-[10px]">
          {profile.level}
        </div>
        <div className="flex-1 min-w-[70px]">
          <div className="flex justify-between items-center text-[10px] font-medium text-text-primary mb-0.5">
            <span>{profile.xp} XP</span>
            <span className="text-text-secondary">{profile.progress_percent}%</span>
          </div>
          <div className="w-full h-1.5 bg-surface-alt rounded-sm overflow-hidden">
            <div
              className="h-full bg-amber-600 rounded-sm motion-safe:transition-[width] duration-300"
              style={{ width: `${profile.progress_percent}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5 bg-surface-raised border border-border rounded-lg">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-md bg-amber-700 flex items-center justify-center text-white font-bold text-lg">
            {profile.level}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-text-muted">
                Рівень {profile.level}
              </span>
              <span className="text-xs font-semibold text-stone-700">
                {profile.title}
              </span>
            </div>
            <div className="flex items-center gap-1.5 mt-1 text-sm font-bold text-stone-900">
              <Zap className="w-4 h-4 text-amber-500 fill-amber-500" />
              <span>{profile.xp} XP накопичено</span>
            </div>
          </div>
        </div>

        <div className="text-right sm:self-center text-xs text-stone-500">
          До наступного рівня:{" "}
          <span className="font-bold text-amber-700">
            {profile.xp_to_next} XP
          </span>
        </div>
      </div>

      <div className="space-y-1.5">
        <div className="flex justify-between items-center text-xs text-stone-500">
          <span>Прогрес рівня</span>
          <span className="font-semibold text-stone-700">{profile.progress_percent}%</span>
        </div>
        <div className="w-full h-3 bg-surface-alt rounded-sm overflow-hidden">
          <div
            className="h-full bg-amber-600 rounded-sm motion-safe:transition-[width] duration-300"
            style={{ width: `${Math.min(100, Math.max(0, profile.progress_percent))}%` }}
          />
        </div>
      </div>
    </div>
  );
}
