"use client";

import * as React from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import { cn } from "./Button";
import { registerOverlay } from "./overlayStack";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: string;
  children: React.ReactNode;
  className?: string;
}

export function Modal({ isOpen, onClose, title, children, className }: ModalProps) {
  const root = React.useRef<HTMLDivElement>(null);
  const panel = React.useRef<HTMLDivElement>(null);
  const closeButton = React.useRef<HTMLButtonElement>(null);
  const close = React.useRef(onClose);
  const titleId = React.useId();
  React.useEffect(() => { close.current = onClose; }, [onClose]);
  React.useEffect(() => {
    if (!isOpen || !root.current || !panel.current) return;
    return registerOverlay({ root: root.current, panel: panel.current, onEscape: () => close.current(), initialFocus: () => closeButton.current });
  }, [isOpen]);

  if (!isOpen || typeof document === "undefined") return null;

  return createPortal(
    <div ref={root} className="fixed inset-0 z-50 flex items-center justify-center">
      <div aria-hidden="true" className="fixed inset-0 bg-stone-900/50 backdrop-blur-sm" onClick={onClose} />
      <div
        ref={panel}
        tabIndex={-1}
        className={cn(
          "relative z-50 w-full max-w-lg rounded-xl bg-white p-6 shadow-xl max-h-[90vh] overflow-y-auto",
          className
        )}
        role="dialog"
        aria-modal="true"
        aria-labelledby={title ? titleId : undefined}
        aria-label={title ? undefined : "Dialog"}
      >
        <div className="flex items-center justify-between mb-4">
          {title && <h2 id={titleId} className="text-lg font-semibold text-stone-900">{title}</h2>}
          <button
            ref={closeButton}
            type="button"
            onClick={onClose}
            className="rounded-full p-1 hover:bg-stone-100 transition-colors focus-visible:ring-2 focus-visible:ring-indigo-500"
            aria-label="Закрити"
          >
            <X className="w-5 h-5 text-stone-500" />
          </button>
        </div>
        <div>{children}</div>
      </div>
    </div>,
    document.body
  );
}
