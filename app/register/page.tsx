import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import RegisterForm from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Create account" };

export default function RegisterPage() {
  return (
    <AuthShell
      title="Create account"
      subtitle="Use a unique username. You will verify your email and set a workspace PIN after registration."
    >
      <RegisterForm />
    </AuthShell>
  );
}
