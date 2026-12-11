"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckCircle2, Loader2 } from "lucide-react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import Field from "./Field";

const USERNAME_PATTERN = /^[a-z0-9_]{3,24}$/;

export default function RegisterForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError("");
    const cleanUsername = username.trim().toLowerCase();
    if (!USERNAME_PATTERN.test(cleanUsername)) {
      setError("Username must contain 3 to 24 lowercase letters, numbers or underscores.");
      return;
    }
    if (displayName.trim().length < 1 || displayName.trim().length > 60) {
      setError("Display name must contain 1 to 60 characters.");
      return;
    }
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
      const { data: available, error: checkError } = await supabase.rpc("is_username_available", {
        p_username: cleanUsername,
      });
      if (checkError) {
        setError("Could not check the username. Try again.");
        return;
      }
      if (!available) {
        setError("That username is already in use.");
        return;
      }

      const { data, error: signUpError } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          data: { username: cleanUsername, display_name: displayName.trim() },
          emailRedirectTo: `${window.location.origin}/auth/callback?next=/workspace`,
        },
      });
      if (signUpError) {
        setError(
          signUpError.message.toLowerCase().includes("already")
            ? "An account with this email already exists."
            : signUpError.message,
        );
        return;
      }
      if (data.session) {
        router.push("/workspace");
        router.refresh();
        return;
      }
      setSent(true);
    } catch {
      setError("Registration is unavailable. Check the site configuration.");
    } finally {
      setLoading(false);
    }
  };

  if (sent) {
    return (
      <div className="text-center">
        <CheckCircle2 size={28} className="mx-auto text-[#4d7c5b]" strokeWidth={1.6} />
        <h2 className="mt-3 text-sm font-semibold text-ink-900 dark:text-ink-50">Verify your email</h2>
        <p className="mt-2 text-[11px] leading-5 text-ink-500 dark:text-ink-400">
          We sent a confirmation link to <span className="font-medium text-ink-700 dark:text-ink-200">{email}</span>.
          Open the link to finish creating your account.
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
    <form onSubmit={submit} className="space-y-3.5">
      <Field
        label="Username"
        name="username"
        value={username}
        onChange={(value) => setUsername(value.toLowerCase().replace(/[^a-z0-9_]/g, ""))}
        autoComplete="username"
        placeholder="your_name"
        hint="3–24 characters"
        maxLength={24}
      />
      <Field
        label="Display name"
        name="display_name"
        value={displayName}
        onChange={setDisplayName}
        autoComplete="name"
        placeholder="Your name"
        maxLength={60}
      />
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
        disabled={loading}
        className="focus-ring flex w-full items-center justify-center gap-2 rounded-[3px] bg-navy-900 px-3 py-2.5 text-sm font-medium text-white hover:bg-navy-800 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-navy-600 dark:hover:bg-navy-500"
      >
        {loading && <Loader2 size={14} className="animate-spin" />}
        Create account
      </button>
      <p className="text-center text-[11px] text-ink-500 dark:text-ink-400">
        Already have an account?{" "}
        <Link href="/login" className="font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]">
          Sign in
        </Link>
      </p>
    </form>
  );
}
