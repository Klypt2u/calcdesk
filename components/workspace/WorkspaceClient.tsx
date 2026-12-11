"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, MailCheck, ShieldCheck } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { apiRequest } from "@/lib/workspace-api";
import type { Preferences, Profile, WorkspaceStatus } from "@/lib/types";
import WorkspaceGate from "./WorkspaceGate";
import PinPanel from "./PinPanel";
import WorkspaceShell from "./WorkspaceShell";

type LoadedStatus = WorkspaceStatus & { profile: Profile; preferences: Preferences };

export default function WorkspaceClient() {
  const router = useRouter();
  const [status, setStatus] = useState<LoadedStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");

  const loadStatus = useCallback(async () => {
    try {
      const data = await apiRequest<WorkspaceStatus>("/api/workspace/status");
      setStatus(data.authenticated ? (data as LoadedStatus) : null);
      setError("");
    } catch {
      setError("Could not load the workspace. Check your connection and try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  useEffect(() => {
    if (!status?.preferences) return;
    document.documentElement.classList.toggle("dark", status.preferences.theme === "dark");
  }, [status?.preferences]);

  const lock = useCallback(async () => {
    try {
      await apiRequest("/api/workspace/pin", { method: "DELETE" });
    } catch {
      // The local lock still applies if the request fails.
    }
    setStatus((current) => (current ? { ...current, unlocked: false } : current));
  }, []);

  useEffect(() => {
    if (!status?.unlocked) return;
    const minutes = status.preferences.workspaceAutoLockMinutes;
    let timer = window.setTimeout(() => void lock(), minutes * 60_000);
    const reset = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => void lock(), minutes * 60_000);
    };
    const onVisibility = () => {
      if (document.visibilityState === "visible") reset();
    };
    document.addEventListener("pointerdown", reset);
    document.addEventListener("keydown", reset);
    document.addEventListener("touchstart", reset, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("pointerdown", reset);
      document.removeEventListener("keydown", reset);
      document.removeEventListener("touchstart", reset);
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [status?.unlocked, status?.preferences.workspaceAutoLockMinutes, lock]);

  const signOut = async () => {
    try {
      await apiRequest("/api/workspace/pin", { method: "DELETE" });
    } catch {
      // Continue with sign out.
    }
    try {
      await getSupabaseBrowserClient().auth.signOut();
    } catch {
      // Session cookies are cleared by the server on the next request.
    }
    router.push("/");
    router.refresh();
  };

  const resendVerification = async () => {
    if (!status?.email) return;
    setResending(true);
    setResendMessage("");
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: resendError } = await supabase.auth.resend({
        type: "signup",
        email: status.email,
        options: { emailRedirectTo: `${window.location.origin}/auth/callback?next=/workspace` },
      });
      setResendMessage(
        resendError ? "Could not send the email. Try again shortly." : "Verification email sent.",
      );
    } catch {
      setResendMessage("Could not send the email. Try again shortly.");
    } finally {
      setResending(false);
    }
  };

  if (loading) {
    return (
      <div className="loading-screen">
        <div className="flex items-center gap-2 text-xs text-ink-500 dark:text-ink-400">
          <Loader2 size={15} className="animate-spin" />
          Opening workspace
        </div>
      </div>
    );
  }

  if (error && !status) {
    return (
      <WorkspaceGate>
        <div className="rounded-[5px] border border-[var(--line)] bg-[var(--panel)] p-5">
          <h1 className="text-sm font-semibold text-ink-900 dark:text-ink-50">Workspace unavailable</h1>
          <p className="mt-2 text-[11px] leading-5 text-ink-500 dark:text-ink-400">{error}</p>
          <button
            type="button"
            onClick={() => {
              setLoading(true);
              void loadStatus();
            }}
            className="focus-ring mt-4 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 dark:bg-navy-600 dark:hover:bg-navy-500"
          >
            Try again
          </button>
        </div>
      </WorkspaceGate>
    );
  }

  if (!status) {
    return (
      <WorkspaceGate
        footer={
          <>
            New to CalcDesk?{" "}
            <Link href="/register" className="font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]">
              Create an account
            </Link>
          </>
        }
      >
        <div className="rounded-[5px] border border-[var(--line)] bg-[var(--panel)] p-5">
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-[4px] border border-ink-200 text-ink-600 dark:border-ink-700 dark:text-ink-300">
              <ShieldCheck size={17} strokeWidth={1.8} />
            </div>
            <div>
              <h1 className="text-[17px] font-semibold text-ink-900 dark:text-ink-50">Sign in required</h1>
              <p className="mt-1 text-[11px] leading-5 text-ink-500 dark:text-ink-400">
                The workspace is private. Sign in to your account, then enter your personal PIN.
              </p>
            </div>
          </div>
          <div className="mt-5 flex gap-2">
            <Link
              href="/login"
              className="focus-ring flex-1 rounded-[3px] bg-navy-900 px-3 py-2.5 text-center text-sm font-medium text-white hover:bg-navy-800 dark:bg-navy-600 dark:hover:bg-navy-500"
            >
              Sign in
            </Link>
            <Link
              href="/register"
              className="focus-ring flex-1 rounded-[3px] border border-ink-200 px-3 py-2.5 text-center text-sm font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-800"
            >
              Create account
            </Link>
          </div>
        </div>
      </WorkspaceGate>
    );
  }

  if (!status.emailVerified) {
    return (
      <WorkspaceGate>
        <div className="rounded-[5px] border border-[var(--line)] bg-[var(--panel)] p-5">
          <MailCheck size={24} className="text-navy-700 dark:text-[#a9c4e2]" strokeWidth={1.6} />
          <h1 className="mt-3 text-[17px] font-semibold text-ink-900 dark:text-ink-50">Verify your email</h1>
          <p className="mt-1.5 text-[11px] leading-5 text-ink-500 dark:text-ink-400">
            Open the confirmation link sent to <span className="font-medium text-ink-700 dark:text-ink-200">{status.email}</span>.
            The workspace opens after verification.
          </p>
          {resendMessage && (
            <p className="mt-3 rounded-[3px] border border-[var(--line)] bg-[var(--panel-muted)] px-3 py-2 text-[11px] text-ink-600 dark:text-ink-300">
              {resendMessage}
            </p>
          )}
          <div className="mt-4 flex gap-2">
            <button
              type="button"
              onClick={resendVerification}
              disabled={resending}
              className="focus-ring flex flex-1 items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2 text-[11px] font-medium text-white hover:bg-navy-800 disabled:opacity-60 dark:bg-navy-600 dark:hover:bg-navy-500"
            >
              {resending && <Loader2 size={13} className="animate-spin" />}
              Resend email
            </button>
            <button
              type="button"
              onClick={signOut}
              className="focus-ring rounded-[3px] border border-ink-200 px-3 py-2 text-[11px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            >
              Sign out
            </button>
          </div>
        </div>
      </WorkspaceGate>
    );
  }

  if (!status.hasPin) {
    return (
      <WorkspaceGate>
        <PinPanel mode="setup" onSuccess={() => void loadStatus()} onSignOut={signOut} />
      </WorkspaceGate>
    );
  }

  if (!status.unlocked) {
    return (
      <WorkspaceGate>
        <PinPanel mode="unlock" onSuccess={() => void loadStatus()} onSignOut={signOut} />
      </WorkspaceGate>
    );
  }

  return (
    <WorkspaceShell
      status={{ profile: status.profile, preferences: status.preferences, email: status.email ?? "" }}
      onLock={lock}
      onSessionExpired={() => void loadStatus()}
      onProfileChange={(profile) => setStatus((current) => (current ? { ...current, profile } : current))}
      onPreferencesChange={(preferences) =>
        setStatus((current) => (current ? { ...current, preferences } : current))
      }
      onSignOut={signOut}
    />
  );
}
