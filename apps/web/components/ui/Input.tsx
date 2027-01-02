import * as React from "react";
import { cn } from "./Button";

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  helperText?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, helperText, id: providedId, "aria-describedby": describedBy, "aria-invalid": invalid, ...props }, ref) => {
    const generatedId = React.useId();
    const id = providedId ?? generatedId;
    const messageId = error || helperText ? `${id}-message` : undefined;
    const description = [describedBy, messageId].filter(Boolean).join(" ") || undefined;
    return (
      <div className="w-full flex flex-col gap-1.5">
        {label && (
          <label htmlFor={id} className="text-sm font-medium text-text-secondary">
            {label}
          </label>
        )}
        <input
          ref={ref}
          id={id}
          aria-describedby={description}
          aria-invalid={error ? true : invalid}
          className={cn(
            "flex min-h-11 min-w-0 w-full rounded-md border border-control-border bg-surface-raised px-3 py-2 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:ring-2 focus:ring-primary-focus disabled:cursor-not-allowed disabled:opacity-50 transition-shadow",
            {
              "border-rose-700 focus:ring-rose-700": error,
            },
            className
          )}
          {...props}
        />
        {(error || helperText) && (
          <p id={messageId}
            className={cn("text-xs", {
              "text-rose-700": error,
              "text-text-muted": !error && helperText,
            })}
          >
            {error || helperText}
          </p>
        )}
      </div>
    );
  }
);
Input.displayName = "Input";
