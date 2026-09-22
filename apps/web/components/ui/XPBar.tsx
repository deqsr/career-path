"use client";

import * as React from "react";
import { XPProfile } from "@/lib/types";
import { Zap, Award } from "lucide-react";

interface XPBarProps {
  profile: XPProfile | null;
  compact?: boolean;
}

export function XPBar({ profile, compact = false }: XPBarProps) {
  if (!profile) return null;

  if (compact) {
    return (
      <div className="flex items-center gap-2 px-2.5 py-1.5 bg-amber-50/80 border border-amber-200/80 rounded-xl text-xs">
        <div className="w-5 h-5 rounded-md bg-amber-500 flex items-center justify-center text-white font-bold text-[10px] shadow-2xs">
          {profile.level}
        </div>
        <div className="flex-1 min-w-[70px]">
          <div className="flex justify-between items-center text-[10px] font-medium text-amber-900 mb-0.5">
            <span>{profile.xp} XP</span>
            <span className="text-amber-600">{profile.progress_percent}%</span>
          </div>
          <div className="w-full h-1.5 bg-amber-200/60 rounded-full overflow-hidden">
            <div
              className="h-full bg-gradient-to-r from-amber-400 to-amber-500 rounded-full transition-all duration-500"
              style={{ width: `${profile.progress_percent}%` }}
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="p-4 sm:p-5 bg-gradient-to-br from-amber-50/60 via-white to-amber-50/30 border border-amber-200/80 rounded-2xl shadow-xs">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-3">
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-400 to-amber-600 flex items-center justify-center text-white font-extrabold text-lg shadow-sm">
            {profile.level}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-700 bg-amber-100/70 px-2 py-0.5 rounded-md">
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
        <div className="w-full h-3 bg-stone-100 rounded-full overflow-hidden p-0.5 border border-stone-200/60">
          <div
            className="h-full bg-gradient-to-r from-amber-400 via-amber-500 to-amber-600 rounded-full transition-all duration-700 shadow-2xs"
            style={{ width: `${Math.max(3, profile.progress_percent)}%` }}
          />
        </div>
      </div>
    </div>
  );
}
