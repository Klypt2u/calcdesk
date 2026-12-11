import type { Metadata } from "next";
import AuthShell from "@/components/auth/AuthShell";
import LoginForm from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Sign in" };

export default function LoginPage() {
  return (
    <AuthShell
      title="Sign in"
      subtitle="Access your private workspace. The calculator stays available without an account."
      footer={<>New to CalcDesk? <a className="font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]" href="/register">Create an account</a></>}
    >
      <LoginForm />
    </AuthShell>
  );
}
