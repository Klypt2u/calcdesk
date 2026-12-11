"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

type ModalProps = {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: React.ReactNode;
  width?: "sm" | "md" | "lg";
};

export default function Modal({ title, subtitle, onClose, children, width = "md" }: ModalProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const widthClass = width === "sm" ? "max-w-[380px]" : width === "lg" ? "max-w-[640px]" : "max-w-[500px]";

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" aria-label="Close dialog" className="absolute inset-0 cursor-default bg-ink-950/40" onClick={onClose} />
      <div className={`fade-in relative z-10 flex max-h-[92dvh] w-full ${widthClass} flex-col overflow-hidden rounded-t-[6px] border border-[var(--line)] bg-[var(--panel)] shadow-panel sm:rounded-[5px]`}>
        <div className="flex shrink-0 items-start justify-between border-b border-[var(--line)] px-4 py-3">
          <div>
            <h2 className="text-sm font-semibold text-ink-900 dark:text-ink-50">{title}</h2>
            {subtitle && <p className="mt-0.5 text-[10px] leading-4 text-ink-500 dark:text-ink-400">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="focus-ring -mr-1 rounded-[3px] p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
            aria-label="Close"
          >
            <X size={16} strokeWidth={1.8} />
          </button>
        </div>
        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto">{children}</div>
      </div>
    </div>
  );
}
