"use client";

import { Delete, RotateCcw } from "lucide-react";
import type { AngleMode, CalculationResult } from "@/lib/calculator/engine";

type DisplayProps = {
  expression: string;
  onChange: (value: string) => void;
  onEvaluate: () => void;
  onClear: () => void;
  onBackspace: () => void;
  result: CalculationResult | null;
  error: string;
  angleMode: AngleMode;
  memoryActive: boolean;
  evaluated: boolean;
};

export default function Display({
  expression,
  onChange,
  onEvaluate,
  onClear,
  onBackspace,
  result,
  error,
  angleMode,
  memoryActive,
  evaluated,
}: DisplayProps) {
  return (
    <div className="px-3 pb-3 pt-2 sm:px-4">
      <div className="mb-1 flex items-center gap-2 text-[10px] font-medium uppercase tracking-wider text-ink-500 dark:text-ink-400">
        <span>{angleMode === "deg" ? "Degrees" : "Radians"}</span>
        {memoryActive && (
          <>
            <span className="text-ink-300 dark:text-ink-600">/</span>
            <span>Memory</span>
          </>
        )}
        {result?.exact && (
          <>
            <span className="text-ink-300 dark:text-ink-600">/</span>
            <span className="normal-case tracking-normal">Fraction {result.exact}</span>
          </>
        )}
        <div className="ml-auto flex gap-1">
          <button
            type="button"
            onClick={onClear}
            className="focus-ring rounded-[3px] p-1 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
            title="Clear expression"
            aria-label="Clear expression"
          >
            <RotateCcw size={14} strokeWidth={1.8} />
          </button>
          <button
            type="button"
            onClick={onBackspace}
            className="focus-ring rounded-[3px] p-1 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
            title="Delete last character"
            aria-label="Delete last character"
          >
            <Delete size={14} strokeWidth={1.8} />
          </button>
        </div>
      </div>

      <input
        value={expression}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") {
            event.preventDefault();
            onEvaluate();
          }
          if (event.key === "Escape") {
            event.preventDefault();
            onClear();
          }
        }}
        placeholder="0"
        aria-label="Calculator expression"
        spellCheck={false}
        autoComplete="off"
        inputMode="text"
        className="display-input w-full border-0 bg-transparent p-0 text-right text-[30px] font-normal leading-tight text-ink-900 outline-none placeholder:text-ink-300 dark:text-ink-50 dark:placeholder:text-ink-600 sm:text-[36px]"
      />

      <div className="mt-1 flex min-h-[34px] items-end justify-end gap-3">
        {error ? (
          <p className="max-w-full truncate text-right text-xs text-[#a83232] dark:text-[#e08c8c]" title={error}>
            {error}
          </p>
        ) : (
          <p
            className={`display-input max-w-full truncate text-right leading-tight ${
              evaluated
                ? "text-[24px] font-medium text-navy-800 dark:text-[#a9c4e2]"
                : "text-[22px] text-ink-500 dark:text-ink-400"
            }`}
            aria-live="polite"
          >
            {result ? `= ${result.display}` : "Ready"}
          </p>
        )}
      </div>
    </div>
  );
}
