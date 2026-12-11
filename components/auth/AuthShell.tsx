import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BrandMark from "@/components/BrandMark";

type AuthShellProps = {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
};

export default function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--page)]">
      <header className="border-b border-[var(--line)] bg-[var(--panel)]">
        <div className="mx-auto flex h-14 w-full max-w-[1080px] items-center justify-between px-4">
          <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-[3px]">
            <BrandMark />
            <span className="text-[15px] font-semibold text-ink-900 dark:text-ink-50">CalcDesk</span>
          </Link>
          <Link
            href="/"
            className="focus-ring flex items-center gap-1.5 rounded-[3px] px-2 py-1.5 text-[11px] font-medium text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
          >
            <ArrowLeft size={13} strokeWidth={1.8} />
            Calculator
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-start justify-center px-4 py-8 sm:items-center sm:py-12">
        <div className="w-full max-w-[400px]">
          <div className="mb-5">
            <h1 className="text-[22px] font-semibold tracking-[-0.02em] text-ink-900 dark:text-ink-50">
              {title}
            </h1>
            <p className="mt-1.5 text-[12px] leading-5 text-ink-500 dark:text-ink-400">{subtitle}</p>
          </div>
          <div className="rounded-[5px] border border-[var(--line)] bg-[var(--panel)] p-5 shadow-[0_1px_2px_rgba(17,20,23,0.04)]">
            {children}
          </div>
          {footer && <div className="mt-4 text-center text-[11px] text-ink-500 dark:text-ink-400">{footer}</div>}
          <p className="mt-6 text-center text-[10px] leading-4 text-ink-400 dark:text-ink-500">
            Your calculator works without an account. The workspace is optional and private.
          </p>
        </div>
      </main>
    </div>
  );
}
