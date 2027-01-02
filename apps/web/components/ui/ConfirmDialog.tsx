"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { AlertTriangle, AlertCircle, Info, Trash2, RotateCcw, X, Loader2 } from "lucide-react";
import { Button } from "./Button";
import { registerOverlay } from "./overlayStack";

export interface ConfirmDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void | Promise<void>;
  title: string;
  description: string;
  confirmText?: string;
  cancelText?: string;
  variant?: "danger" | "warning" | "info";
  iconType?: "trash" | "reset" | "warning" | "info";
  isLoading?: boolean;
}

export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmText = "Підтвердити",
  cancelText = "Скасувати",
  variant = "danger",
  iconType,
  isLoading = false,
}: ConfirmDialogProps) {
  const [mounted, setMounted] = React.useState(false);
  const root = React.useRef<HTMLDivElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const cancel = React.useRef<HTMLButtonElement>(null);
  const closeButton = React.useRef<HTMLButtonElement>(null);
  const close = React.useRef(onClose);
  const loading = React.useRef(isLoading);
  const titleId = React.useId();
  const descriptionId = React.useId();
  React.useEffect(() => { close.current = onClose; loading.current = isLoading; }, [onClose, isLoading]);

  React.useEffect(() => {
    setMounted(true);
  }, []);

  React.useEffect(() => {
    if (!mounted || !isOpen || !root.current || !panel.current) return;
    return registerOverlay({ root: root.current, panel: panel.current,
      onEscape: () => { if (!loading.current) close.current(); },
      initialFocus: () => cancel.current ?? closeButton.current });
  }, [mounted, isOpen]);

  if (!mounted || !isOpen) return null;

  const renderIcon = () => {
    const type = iconType || (variant === "danger" ? "trash" : variant === "warning" ? "reset" : "info");

    switch (type) {
      case "trash":
        return (
          <div className="w-10 h-10 shrink-0 rounded-md bg-rose-100 border border-rose-200 flex items-center justify-center text-rose-600">
            <Trash2 className="w-6 h-6" />
          </div>
        );
      case "reset":
        return (
          <div className="w-10 h-10 shrink-0 rounded-md bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
            <RotateCcw className="w-6 h-6" />
          </div>
        );
      case "warning":
        return (
          <div className="w-10 h-10 shrink-0 rounded-md bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
            <AlertTriangle className="w-6 h-6" />
          </div>
        );
      case "info":
      default:
        return (
          <div className="w-10 h-10 shrink-0 rounded-md bg-indigo-100 border border-indigo-200 flex items-center justify-center text-indigo-700">
            <Info className="w-6 h-6" />
          </div>
        );
    }
  };

  const getConfirmButtonClasses = () => {
    switch (variant) {
      case "danger":
        return "bg-rose-700 hover:bg-rose-800 text-white font-semibold";
      case "warning":
        return "bg-amber-700 hover:bg-amber-800 text-white font-semibold";
      case "info":
      default:
        return "bg-primary hover:bg-primary-hover text-white font-semibold";
    }
  };

  return createPortal(
    <div
      ref={root}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6"
    >
      {/* Backdrop */}
      <div aria-hidden="true"
        className="fixed inset-0 bg-stone-950/50"
        onClick={isLoading ? undefined : onClose}
      />

      {/* Modal Dialog Card */}
      <div ref={panel} tabIndex={-1} role="dialog" aria-modal="true" aria-labelledby={titleId} aria-describedby={descriptionId} className="relative z-50 w-full max-w-md max-h-[90dvh] overflow-y-auto rounded-lg bg-surface-raised p-4 sm:p-6 shadow-modal border border-border space-y-5">
        <div className="flex items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            {renderIcon()}
            <div className="min-w-0 space-y-1 [overflow-wrap:anywhere]">
              <h3 id={titleId} className="text-base sm:text-lg font-bold text-stone-900 leading-tight">
                {title}
              </h3>
              <p id={descriptionId} className="text-xs sm:text-sm text-stone-600 leading-relaxed font-normal">
                {description}
              </p>
            </div>
          </div>

          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            disabled={isLoading}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-md text-text-muted hover:bg-surface-alt hover:text-text-primary transition-colors focus-visible:ring-2 focus-visible:ring-primary-focus"
            aria-label="Закрити"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Buttons */}
        <div className="flex flex-wrap items-center justify-end gap-3 pt-2">
          {cancelText && (
            <Button
              ref={cancel}
              type="button"
              variant="secondary"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
              className="text-stone-700 font-medium"
            >
              {cancelText}
            </Button>
          )}

          <Button
            type="button"
            size="sm"
            onClick={onConfirm}
            disabled={isLoading}
            className={getConfirmButtonClasses()}
          >
            {isLoading && <Loader2 className="w-4 h-4 mr-1.5 animate-spin" />}
            {confirmText}
          </Button>
        </div>
      </div>
    </div>,
    document.body
  );
}
