"use client";

import type { ReactNode } from "react";

type CalcButtonProps = {
  children: ReactNode;
  onClick: () => void;
  variant?: "default" | "primary" | "function" | "danger";
  className?: string;
  title?: string;
  ariaLabel?: string;
  span?: number;
};

export default function CalcButton({
  children,
  onClick,
  variant = "default",
  className = "",
  title,
  ariaLabel,
  span,
}: CalcButtonProps) {
  const variantClass =
    variant === "primary"
      ? "key-primary text-[15px]"
      : variant === "danger"
        ? "key-danger text-[15px]"
        : variant === "function"
          ? "key-function"
          : "text-[16px] font-medium";

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      aria-label={ariaLabel}
      className={`key focus-ring flex items-center justify-center px-1 ${variantClass} ${className}`}
      style={span ? { gridColumn: `span ${span} / span ${span}` } : undefined}
    >
      {children}
    </button>
  );
}
