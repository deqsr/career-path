import * as React from "react";
import { cn } from "./Button";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  padding?: "none" | "sm" | "md" | "lg";
  withShadow?: boolean;
  withBorder?: boolean;
}

export const Card = React.forwardRef<HTMLDivElement, CardProps>(
  ({ className, padding = "md", withShadow = true, withBorder = true, ...props }, ref) => {
    return (
      <div
        ref={ref}
        className={cn(
          "min-w-0 rounded-lg bg-surface-raised",
          {
            "p-0": padding === "none",
            "p-3": padding === "sm",
            "p-5": padding === "md",
            "p-8": padding === "lg",
            "shadow-card": withShadow,
            "border border-border": withBorder,
          },
          className
        )}
        {...props}
      />
    );
  }
);
Card.displayName = "Card";
