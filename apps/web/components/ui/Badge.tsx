import * as React from "react";
import { cn } from "./Button";

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: "success" | "warning" | "info" | "neutral" | "danger" | "purple";
}

export const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(
  ({ className, variant = "neutral", ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold transition-colors",
          {
            "bg-emerald-100 text-emerald-800": variant === "success",
            "bg-amber-100 text-amber-800": variant === "warning",
            "bg-indigo-100 text-indigo-800": variant === "info",
            "bg-stone-100 text-stone-800": variant === "neutral",
            "bg-rose-100 text-rose-800": variant === "danger",
            "bg-purple-100 text-purple-800 border border-purple-200/60": variant === "purple",
          },
          className
        )}
        {...props}
      />
    );
  }
);
Badge.displayName = "Badge";
