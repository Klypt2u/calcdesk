"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import Field from "./Field";

export default function ResetPasswordForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [ready, setReady] = useState(false);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    try {
      const supabase = getSupabaseBrowserClient();
      supabase.auth.getSession().then(({ data }) => {
        if (data.session) setReady(true);
        else setError("This reset link is invalid or has expired. Request a new link.");
      });
    } catch {
      setError("Password reset is unavailable. Check the site configuration.");
    }
  }, []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    if (password.length < 10 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      setError("Use at least 10 characters with a letter and a number.");
      return;
    }
    if (password !== confirm) {
      setError("The passwords do not match.");
      return;
    }
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { error: updateError } = await supabase.auth.updateUser({ password });
      if (updateError) {
        setError(updateError.message);
        return;
      }
      router.push("/workspace");
      router.refresh();
    } catch {
      setError("Could not update the password.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <Field
        label="New password"
        name="password"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="new-password"
        placeholder="At least 10 characters"
        hint="Letter and number"
      />
      <Field
        label="Confirm password"
        name="confirm_password"
        type="password"
        value={confirm}
        onChange={setConfirm}
        autoComplete="new-password"
        placeholder="Repeat password"
      />
      {error && (
        <p role="alert" className="rounded-[3px] border border-[#d9b3b3] bg-[#fbf2f2] px-3 py-2 text-[11px] leading-5 text-[#8b2f2f] dark:border-[#5c3434] dark:bg-[#2a1d1d] dark:text-[#e3a3a3]">
          {error}
        </p>
      )}
      <button
        type="submit"
        disabled={loading || !ready}
        className="focus-ring flex w-full items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2.5 text-sm font-medium text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-navy-600 dark:hover:bg-navy-500"
      >
        {loading && <Loader2 size={14} className="animate-spin" />}
        Set new password
      </button>
    </form>
  );
}
