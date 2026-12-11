"use client";

import { useMemo, useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { UNIT_CATEGORIES, convertUnit } from "@/lib/calculator/engine";

export default function ConvertPanel() {
  const categoryKeys = Object.keys(UNIT_CATEGORIES);
  const [category, setCategory] = useState(categoryKeys[0]);
  const [amount, setAmount] = useState("1");
  const [from, setFrom] = useState(UNIT_CATEGORIES[categoryKeys[0]].units[0].value);
  const [to, setTo] = useState(UNIT_CATEGORIES[categoryKeys[0]].units[1].value);

  const units = UNIT_CATEGORIES[category].units;

  const result = useMemo(() => {
    const numeric = Number(amount);
    if (amount.trim() === "" || !Number.isFinite(numeric)) {
      return { display: "Enter a number", error: true, converted: null as number | null };
    }
    try {
      const converted = convertUnit(numeric, from, to);
      return { display: converted.display, error: false, converted: converted.value };
    } catch (error) {
      return {
        display: error instanceof Error ? error.message : "Conversion failed",
        error: true,
        converted: null,
      };
    }
  }, [amount, from, to]);

  const categoryChange = (next: string) => {
    setCategory(next);
    const nextUnits = UNIT_CATEGORIES[next].units;
    setFrom(nextUnits[0].value);
    setTo(nextUnits[1]?.value ?? nextUnits[0].value);
  };

  const fromUnit = units.find((unit) => unit.value === from);
  const toUnit = units.find((unit) => unit.value === to);

  return (
    <div className="p-3 sm:p-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-ink-600 dark:text-ink-300">
            Category
          </span>
          <select
            value={category}
            onChange={(event) => categoryChange(event.target.value)}
            className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-sm text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
          >
            {Object.entries(UNIT_CATEGORIES).map(([key, value]) => (
              <option key={key} value={key}>
                {value.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-ink-600 dark:text-ink-300">
            Value
          </span>
          <input
            value={amount}
            onChange={(event) => setAmount(event.target.value.replace(/[^0-9.eE+-]/g, ""))}
            inputMode="decimal"
            className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 font-mono text-sm text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
            aria-label="Value to convert"
          />
        </label>
      </div>

      <div className="mt-3 grid items-end gap-2 sm:grid-cols-[1fr_36px_1fr]">
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-ink-600 dark:text-ink-300">From</span>
          <select
            value={from}
            onChange={(event) => setFrom(event.target.value)}
            className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-sm text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
          >
            {units.map((unit) => (
              <option key={unit.value} value={unit.value}>
                {unit.label}
              </option>
            ))}
          </select>
        </label>
        <button
          type="button"
          onClick={() => {
            setFrom(to);
            setTo(from);
          }}
          className="focus-ring mb-0.5 flex h-9 w-9 items-center justify-center justify-self-center rounded-[3px] border border-ink-200 text-ink-500 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
          title="Swap units"
          aria-label="Swap units"
        >
          <ArrowLeftRight size={15} strokeWidth={1.8} />
        </button>
        <label className="block">
          <span className="mb-1 block text-[11px] font-medium text-ink-600 dark:text-ink-300">To</span>
          <select
            value={to}
            onChange={(event) => setTo(event.target.value)}
            className="focus-ring w-full rounded-[3px] border border-ink-200 bg-white px-2.5 py-2 text-sm text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
          >
            {units.map((unit) => (
              <option key={unit.value} value={unit.value}>
                {unit.label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="mt-4 rounded-[4px] border border-ink-200 bg-ink-50 px-4 py-5 dark:border-ink-700 dark:bg-ink-900">
        <div className="text-[10px] font-medium uppercase tracking-wider text-ink-500 dark:text-ink-400">
          Converted value
        </div>
        <div
          className={`mt-1 break-words text-right text-[28px] font-medium leading-tight ${
            result.error ? "text-[#a83232] dark:text-[#e08c8c]" : "text-ink-900 dark:text-ink-50"
          }`}
        >
          {result.display}
        </div>
        {!result.error && (
          <>
            <div className="mt-1 text-right text-xs text-ink-500 dark:text-ink-400">
              {toUnit?.label}
            </div>
            <div className="mt-4 border-t border-ink-200 pt-3 text-[11px] text-ink-500 dark:border-ink-700 dark:text-ink-400">
              {Number(amount).toLocaleString("en-US", { maximumFractionDigits: 10 })}{" "}
              {fromUnit?.label.toLowerCase()} = {result.display} {toUnit?.label.toLowerCase()}
            </div>
          </>
        )}
      </div>

      <p className="mt-3 text-[10px] leading-4 text-ink-400 dark:text-ink-500">
        Unit conversions use standard SI definitions and US customary values. They work without a
        connection.
      </p>
    </div>
  );
}
