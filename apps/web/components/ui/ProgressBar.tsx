import * as React from "react";
import { cn } from "./Button";

export interface ProgressBarProps {
  progress: number;
  label?: string;
  showPercent?: boolean;
  className?: string;
}

export function ProgressBar({ progress, label, showPercent = true, className }: ProgressBarProps) {
  const safeProgress = Math.min(100, Math.max(0, progress));
  
  return (
    <div className={cn("w-full", className)}>
      {(label || showPercent) && (
        <div className="flex justify-between items-center mb-1.5">
          {label && <span className="text-xs font-medium text-stone-600">{label}</span>}
          {showPercent && <span className="text-xs font-medium text-stone-500">{Math.round(safeProgress)}%</span>}
        </div>
      )}
      <div className="h-2 w-full bg-stone-100 rounded-full overflow-hidden">
        <div
          className="h-full bg-emerald-500 transition-all duration-500 ease-out rounded-full"
          style={{ width: `${safeProgress}%` }}
        />
      </div>
    </div>
  );
}
