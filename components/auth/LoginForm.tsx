"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import Field from "./Field";

export default function LoginForm() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    setLoading(true);
    try {
      const supabase = getSupabaseBrowserClient();
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email: email.trim(),
        password,
      });
      if (signInError) {
        setError(
          signInError.message.toLowerCase().includes("email not confirmed")
            ? "Verify your email before signing in. Check your inbox for the confirmation link."
            : "Email or password is incorrect.",
        );
        return;
      }
      if (data.user && !data.user.email_confirmed_at && !data.user.confirmed_at) {
        await supabase.auth.signOut();
        setError("Verify your email before signing in. Check your inbox for the confirmation link.");
        return;
      }
      router.push("/workspace");
      router.refresh();
    } catch {
      setError("Sign in is unavailable. Check the site configuration.");
    } finally {
      setLoading(false);
    }
  };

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
      <Field
        label="Password"
        name="password"
        type="password"
        value={password}
        onChange={setPassword}
        autoComplete="current-password"
        placeholder="Your password"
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
        Sign in
      </button>
      <div className="flex items-center justify-between text-[11px]">
        <Link href="/forgot-password" className="font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]">
          Forgot password
        </Link>
        <Link href="/register" className="font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]">
          Create account
        </Link>
      </div>
    </form>
  );
}
