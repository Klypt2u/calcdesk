"use client";

import { useState } from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import Field from "./Field";

export default function ForgotPasswordForm() {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: `${window.location.origin}/auth/callback?next=/reset-password`,
      });
      if (resetError) {
        setError("Could not send the reset email. Try again shortly.");
        return;
      }
      setSent(true);
    } catch {
      setError("Password recovery is unavailable. Check the site configuration.");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="text-center">
        <CheckCircle2 size={28} className="mx-auto text-[#4d7c5b]" strokeWidth={1.6} />
        <h2 className="mt-3 text-sm font-semibold text-ink-900 dark:text-ink-50">Check your email</h2>
        <p className="mt-2 text-[11px] leading-5 text-ink-500 dark:text-ink-400">
          If an account exists for {email}, a password reset link is on its way.
        </p>
        <Link
          href="/login"
          className="focus-ring mt-4 inline-flex rounded-[3px] border border-ink-200 px-3 py-2 text-[11px] font-medium text-ink-700 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-200 dark:hover:bg-ink-800"
        >
          Return to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="Email"
        name="email"
        type="email"
        value={email}
        onChange={setEmail}
        autoComplete="email"
        placeholder="you@example.com"
      />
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
        Send reset link
      </button>
      <p className="text-center text-[11px] text-ink-500 dark:text-ink-400">
        <Link href="/login" className="font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]">
          Back to sign in
        </Link>
      </p>
    </form>
  );
}
