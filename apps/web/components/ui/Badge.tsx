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
          "inline-flex min-w-0 max-w-full items-center rounded-md border border-transparent px-2 py-0.5 text-xs font-medium [overflow-wrap:anywhere]",
          {
            "bg-emerald-100 text-emerald-800": variant === "success",
            "bg-amber-100 text-amber-800": variant === "warning",
            "bg-slate-100 text-slate-800": variant === "info",
            "bg-surface-alt text-text-secondary border-border": variant === "neutral",
            "bg-rose-100 text-rose-800": variant === "danger",
            "bg-primary-soft text-primary-ink border-primary-border": variant === "purple",
          },
          className
        )}
        {...props}
      />
    );
  }
);
Badge.displayName = "Badge";
