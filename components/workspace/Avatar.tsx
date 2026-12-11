"use client";

import { useState } from "react";
import { initials } from "@/lib/workspace-utils";

type AvatarProps = {
  name: string;
  url?: string | null;
  size?: number;
  className?: string;
  square?: boolean;
};

export default function Avatar({ name, url, size = 36, className = "", square = false }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  const dimension = { width: size, height: size, minWidth: size };
  if (url && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={url}
        alt=""
        width={size}
        height={size}
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`${square ? "rounded-[4px]" : "rounded-full"} border border-black/5 object-cover dark:border-white/10 ${className}`}
        style={dimension}
      />
    );
  }
  return (
    <span
      aria-hidden="true"
      className={`${square ? "rounded-[4px]" : "rounded-full"} inline-flex shrink-0 items-center justify-center border border-navy-200 bg-navy-100 font-semibold text-navy-800 dark:border-navy-700 dark:bg-navy-800 dark:text-navy-100 ${className}`}
      style={{ ...dimension, fontSize: Math.max(10, Math.round(size * 0.34)) }}
    >
      {initials(name)}
    </span>
  );
}
