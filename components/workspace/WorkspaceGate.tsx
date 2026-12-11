import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import BrandMark from "@/components/BrandMark";

type WorkspaceGateProps = {
  children: React.ReactNode;
  footer?: React.ReactNode;
};

export default function WorkspaceGate({ children, footer }: WorkspaceGateProps) {
  return (
    <div className="flex min-h-dvh flex-col bg-[var(--page)]">
      <header className="border-b border-[var(--line)] bg-[var(--panel)]">
        <div className="mx-auto flex h-14 w-full max-w-[1080px] items-center justify-between px-4">
          <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-[3px]">
            <BrandMark />
            <span className="text-[15px] font-semibold text-ink-900 dark:text-ink-50">CalcDesk</span>
            <span className="hidden h-4 w-px bg-[var(--line)] sm:block" />
            <span className="hidden text-[11px] font-medium text-ink-500 dark:text-ink-400 sm:block">Workspace</span>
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
        <div className="w-full max-w-[420px]">
          {children}
          {footer && <div className="mt-4 text-center text-[11px] text-ink-500 dark:text-ink-400">{footer}</div>}
        </div>
      </main>
    </div>
  );
}
