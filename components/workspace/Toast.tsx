"use client";

import { useEffect } from "react";
import { X } from "lucide-react";

type ToastProps = {
  message: string;
  tone?: "error" | "success";
  onClose: () => void;
};

export default function Toast({ message, tone = "error", onClose }: ToastProps) {
  useEffect(() => {
    const timer = window.setTimeout(onClose, 5000);
    return () => window.clearTimeout(timer);
  }, [message, onClose]);

  return (
    <div className="fixed bottom-4 left-1/2 z-[60] w-[calc(100%-2rem)] max-w-[420px] -translate-x-1/2">
      <div
        role="status"
        className={`flex items-start gap-3 rounded-[4px] border px-3 py-2.5 shadow-panel ${
          tone === "success"
            ? "border-[#a9c4b0] bg-[#f1f7f2] text-[#315c3b] dark:border-[#3d5b43] dark:bg-[#1b2620] dark:text-[#b9d8c0]"
            : "border-[#d9b3b3] bg-[#fbf2f2] text-[#8b2f2f] dark:border-[#5c3434] dark:bg-[#2a1d1d] dark:text-[#e3a3a3]"
        }`}
      >
        <p className="flex-1 text-[11px] leading-5">{message}</p>
        <button type="button" onClick={onClose} className="focus-ring rounded-[2px] p-0.5" aria-label="Dismiss">
          <X size={13} />
        </button>
      </div>
    </div>
  );
}
