import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import ForgotPasswordForm from "@/components/auth/ForgotPasswordForm";

export const metadata: Metadata = { title: "Password recovery" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Password recovery"
      subtitle="Enter the email address on your account. We will send a secure reset link."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
