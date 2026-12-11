"use client";

import { useState } from "react";
import Link from "next/link";
import { KeyRound, Loader2, LockKeyhole } from "lucide-react";
import { apiRequest, WorkspaceApiError } from "@/lib/workspace-api";

type PinPanelProps = {
  mode: "setup" | "unlock";
  onSuccess: () => void;
  onSignOut: () => void;
};

export default function PinPanel({ mode, onSuccess, onSignOut }: PinPanelProps) {
  const [pin, setPin] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (!/^[0-9]{4,8}$/.test(pin)) {
      setError("Enter a PIN with 4 to 8 digits.");
      return;
    }
    if (mode === "setup" && pin !== confirm) {
      setError("The PINs do not match.");
      return;
    }
    setLoading(true);
    try {
      await apiRequest("/api/workspace/pin", {
        method: "POST",
        body: JSON.stringify({ action: mode === "setup" ? "set" : "verify", pin }),
      });
      setPin("");
      setConfirm("");
      onSuccess();
    } catch (caught) {
      setError(caught instanceof WorkspaceApiError ? caught.message : "Could not unlock the workspace.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="rounded-[5px] border border-[var(--line)] bg-[var(--panel)] p-5 shadow-[0_1px_2px_rgba(17,20,23,0.04)]">
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-ink-200 text-ink-600 dark:border-ink-700 dark:text-ink-300">
          {mode === "setup" ? <KeyRound size={17} strokeWidth={1.8} /> : <LockKeyhole size={17} strokeWidth={1.8} />}
        </div>
        <div>
          <h1 className="text-[17px] font-semibold tracking-[-0.01em] text-ink-900 dark:text-ink-50">
            {mode === "setup" ? "Create a workspace PIN" : "Workspace locked"}
          </h1>
          <p className="mt-1 text-[11px] leading-5 text-ink-500 dark:text-ink-400">
            {mode === "setup"
              ? "Choose a personal 4 to 8 digit PIN. You will enter it each time you open private conversations."
              : "Enter your personal PIN to open conversations. Five incorrect attempts lock the workspace for five minutes."}
          </p>
        </div>
      </div>

      <form onSubmit={submit} className="mt-5 space-y-3">
        <label className="block">
          <span className="mb-1.5 block text-[11px] font-medium text-ink-700 dark:text-ink-200">
            {mode === "setup" ? "New PIN" : "PIN"}
          </span>
          <input
            type="password"
            inputMode="numeric"
            pattern="[0-9]*"
            maxLength={8}
            value={pin}
            onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 8))}
            autoFocus
            autoComplete="off"
            placeholder="••••"
            className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-3 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-50"
            aria-label="Workspace PIN"
          />
        </label>
        {mode === "setup" && (
          <label className="block">
            <span className="mb-1.5 block text-[11px] font-medium text-ink-700 dark:text-ink-200">
              Confirm PIN
            </span>
            <input
              type="password"
              inputMode="numeric"
              pattern="[0-9]*"
              maxLength={8}
              value={confirm}
              onChange={(event) => setConfirm(event.target.value.replace(/\D/g, "").slice(0, 8))}
              autoComplete="off"
              placeholder="••••"
              className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-3 py-2.5 text-center font-mono text-lg tracking-[0.35em] text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-50"
              aria-label="Confirm workspace PIN"
            />
          </label>
        )}

        {error && (
          <p role="alert" className="rounded-[3px] border border-[#d9b3b3] bg-[#fbf2f2] px-3 py-2 text-[11px] leading-5 text-[#8b2f2f] dark:border-[#5c3434] dark:bg-[#2a1d1d] dark:text-[#e3a3a3]">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="focus-ring flex w-full items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2.5 text-sm font-medium text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-navy-600 dark:hover:bg-navy-500"
        >
          {loading && <Loader2 size={14} className="animate-spin" />}
          {mode === "setup" ? "Create PIN and open" : "Unlock workspace"}
        </button>
      </form>

      <div className="mt-4 flex items-center justify-between border-t border-[var(--line)] pt-3 text-[10px]">
        <Link href="/" className="font-medium text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100">
          Return to calculator
        </Link>
        <button
          type="button"
          onClick={onSignOut}
          className="focus-ring rounded-[2px] font-medium text-ink-500 hover:text-ink-800 dark:text-ink-400 dark:hover:text-ink-100"
        >
          Sign out
        </button>
      </div>
    </div>
  );
}
