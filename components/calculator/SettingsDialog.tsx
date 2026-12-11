"use client";

import { useEffect } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Check,
  LockKeyhole,
  Monitor,
  Moon,
  Sun,
  X,
} from "lucide-react";
import type { AngleMode } from "@/lib/calculator/engine";

type SettingsDialogProps = {
  open: boolean;
  onClose: () => void;
  theme: "light" | "dark";
  onThemeChange: (theme: "light" | "dark") => void;
  angleMode: AngleMode;
  onAngleModeChange: (mode: AngleMode) => void;
};

export default function SettingsDialog({
  open,
  onClose,
  theme,
  onThemeChange,
  angleMode,
  onAngleModeChange,
}: SettingsDialogProps) {
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3" role="dialog" aria-modal="true" aria-label="Calculator settings">
      <button
        type="button"
        aria-label="Close settings"
        className="absolute inset-0 cursor-default bg-ink-950/35"
        onClick={onClose}
      />
      <div className="fade-in relative z-10 w-full max-w-[440px] rounded-[5px] border border-[var(--line)] bg-[var(--panel)] shadow-panel">
        <div className="flex h-12 items-center justify-between border-b border-[var(--line)] px-4">
          <div>
            <div className="text-sm font-semibold text-ink-900 dark:text-ink-50">Calculator settings</div>
            <div className="text-[10px] text-ink-500 dark:text-ink-400">Preferences are saved on this device</div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="focus-ring rounded-[3px] p-1.5 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
            aria-label="Close settings"
          >
            <X size={16} strokeWidth={1.8} />
          </button>
        </div>

        <div className="space-y-5 p-4">
          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              Appearance
            </h3>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => onThemeChange("light")}
                className={`focus-ring flex items-center gap-2 rounded-[4px] border px-3 py-2.5 text-left text-xs font-medium ${
                  theme === "light"
                    ? "border-navy-700 bg-navy-50 text-navy-900"
                    : "border-ink-200 text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                }`}
              >
                <Sun size={15} strokeWidth={1.8} />
                Light
                {theme === "light" && <Check size={14} className="ml-auto" />}
              </button>
              <button
                type="button"
                onClick={() => onThemeChange("dark")}
                className={`focus-ring flex items-center gap-2 rounded-[4px] border px-3 py-2.5 text-left text-xs font-medium ${
                  theme === "dark"
                    ? "border-navy-400 bg-ink-800 text-white"
                    : "border-ink-200 text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                }`}
              >
                <Moon size={15} strokeWidth={1.8} />
                Dark
                {theme === "dark" && <Check size={14} className="ml-auto" />}
              </button>
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-[10px] text-ink-400 dark:text-ink-500">
              <Monitor size={12} strokeWidth={1.7} />
              Theme applies to the calculator and workspace.
            </p>
          </section>

          <section>
            <h3 className="mb-2 text-[11px] font-semibold uppercase tracking-wide text-ink-500 dark:text-ink-400">
              Angle unit
            </h3>
            <div className="grid grid-cols-2 gap-2">
              {(["deg", "rad"] as AngleMode[]).map((mode) => (
                <button
                  key={mode}
                  type="button"
                  onClick={() => onAngleModeChange(mode)}
                  className={`focus-ring rounded-[4px] border px-3 py-2 text-left text-xs font-medium ${
                    angleMode === mode
                      ? "border-navy-700 bg-navy-50 text-navy-900 dark:border-navy-400 dark:bg-ink-800 dark:text-white"
                      : "border-ink-200 text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
                  }`}
                >
                  {mode === "deg" ? "Degrees" : "Radians"}
                </button>
              ))}
            </div>
          </section>

          <section className="border-t border-[var(--line)] pt-4">
            <div className="flex items-start gap-3">
              <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-[4px] border border-ink-200 text-ink-600 dark:border-ink-700 dark:text-ink-300">
                <LockKeyhole size={15} strokeWidth={1.8} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-semibold text-ink-800 dark:text-ink-100">Workspace</h3>
                  <span className="rounded-[2px] border border-ink-200 px-1 py-0.5 text-[9px] font-medium uppercase tracking-wide text-ink-500 dark:border-ink-700 dark:text-ink-400">
                    Private
                  </span>
                </div>
                <p className="mt-1 text-[11px] leading-5 text-ink-500 dark:text-ink-400">
                  Private conversations are protected by your account and a personal PIN.
                </p>
                <Link
                  href="/workspace"
                  className="focus-ring mt-2 inline-flex items-center gap-1.5 rounded-[3px] bg-navy-900 px-2.5 py-1.5 text-[11px] font-medium text-white hover:bg-navy-800 dark:bg-navy-600 dark:hover:bg-navy-500"
                >
                  Open workspace
                  <ArrowRight size={12} strokeWidth={1.8} />
                </Link>
              </div>
            </div>
          </section>

          <div className="flex items-center justify-between border-t border-[var(--line)] pt-3 text-[10px] text-ink-400 dark:text-ink-500">
            <span>CalcDesk 1.0</span>
            <span>Works offline</span>
          </div>
        </div>
      </div>
    </div>
  );
}
