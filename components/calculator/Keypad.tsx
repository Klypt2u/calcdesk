"use client";

import { Delete } from "lucide-react";
import CalcButton from "./CalcButton";

type KeypadProps = {
  scientific: boolean;
  onInsert: (value: string) => void;
  onEvaluate: () => void;
  onClear: () => void;
  onBackspace: () => void;
  onToggleSign: () => void;
  memoryValue: number;
  onMemoryClear: () => void;
  onMemoryRecall: () => void;
  onMemoryAdd: () => void;
  onMemorySubtract: () => void;
};

const SCIENTIFIC_KEYS: Array<{ label: string; insert: string; title: string }> = [
  { label: "sin", insert: "sin(", title: "Sine" },
  { label: "cos", insert: "cos(", title: "Cosine" },
  { label: "tan", insert: "tan(", title: "Tangent" },
  { label: "ln", insert: "ln(", title: "Natural logarithm" },
  { label: "log", insert: "log(", title: "Base 10 logarithm" },
  { label: "sin⁻¹", insert: "asin(", title: "Inverse sine" },
  { label: "cos⁻¹", insert: "acos(", title: "Inverse cosine" },
  { label: "tan⁻¹", insert: "atan(", title: "Inverse tangent" },
  { label: "10ˣ", insert: "10^", title: "Ten to the power" },
  { label: "eˣ", insert: "e^", title: "e to the power" },
];

export default function Keypad({
  scientific,
  onInsert,
  onEvaluate,
  onClear,
  onBackspace,
  onToggleSign,
  memoryValue,
  onMemoryClear,
  onMemoryRecall,
  onMemoryAdd,
  onMemorySubtract,
}: KeypadProps) {
  return (
    <div>
      <div className="mb-2 flex items-center gap-1.5">
        <div className="flex items-center gap-1 text-[10px] font-medium uppercase tracking-wide text-ink-500 dark:text-ink-400">
          <span className="rounded-[3px] border border-ink-200 px-1.5 py-0.5 dark:border-ink-700">M</span>
          <span className="min-w-[58px] truncate font-mono normal-case text-ink-700 dark:text-ink-200">
            {memoryValue === 0 ? "0" : String(memoryValue)}
          </span>
        </div>
        <div className="ml-auto grid grid-cols-4 gap-1">
          {[
            { label: "MC", action: onMemoryClear, title: "Clear memory" },
            { label: "MR", action: onMemoryRecall, title: "Recall memory" },
            { label: "M+", action: onMemoryAdd, title: "Add to memory" },
            { label: "M−", action: onMemorySubtract, title: "Subtract from memory" },
          ].map((item) => (
            <button
              key={item.label}
              type="button"
              onClick={item.action}
              title={item.title}
              className="focus-ring min-w-[34px] rounded-[3px] border border-ink-200 bg-transparent px-2 py-1 text-[10px] font-semibold text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            >
              {item.label}
            </button>
          ))}
        </div>
      </div>

      {scientific && (
        <div className="mb-2 grid grid-cols-5 gap-1.5">
          {SCIENTIFIC_KEYS.map((item) => (
            <CalcButton
              key={item.label}
              onClick={() => onInsert(item.insert)}
              variant="function"
              title={item.title}
              ariaLabel={item.title}
            >
              {item.label}
            </CalcButton>
          ))}
          <CalcButton onClick={() => onInsert("sqrt(")} variant="function" title="Square root">
            √
          </CalcButton>
          <CalcButton onClick={() => onInsert("^2")} variant="function" title="Square">
            x²
          </CalcButton>
          <CalcButton onClick={() => onInsert("^")} variant="function" title="Power">
            xʸ
          </CalcButton>
          <CalcButton onClick={() => onInsert("pi")} variant="function" title="Pi">
            π
          </CalcButton>
          <CalcButton onClick={() => onInsert("e")} variant="function" title="Euler's number">
            e
          </CalcButton>
          <CalcButton onClick={() => onInsert("!")} variant="function" title="Factorial">
            n!
          </CalcButton>
          <CalcButton onClick={() => onInsert("abs(")} variant="function" title="Absolute value">
            |x|
          </CalcButton>
          <CalcButton onClick={() => onInsert("1/")} variant="function" title="Reciprocal">
            1/x
          </CalcButton>
          <CalcButton onClick={() => onInsert("nCr(")} variant="function" title="Combinations">
            nCr
          </CalcButton>
          <CalcButton onClick={() => onInsert("mod(")} variant="function" title="Modulo">
            mod
          </CalcButton>
        </div>
      )}

      <div className="grid grid-cols-5 gap-1.5">
        <CalcButton onClick={onClear} variant="danger" title="Clear">
          AC
        </CalcButton>
        <CalcButton onClick={onBackspace} variant="function" title="Delete last character" ariaLabel="Backspace">
          <Delete size={17} strokeWidth={1.8} />
        </CalcButton>
        <CalcButton onClick={() => onInsert("%")} variant="function" title="Percent">
          %
        </CalcButton>
        <CalcButton onClick={() => onInsert("(")} variant="function" title="Open parenthesis">
          (
        </CalcButton>
        <CalcButton onClick={() => onInsert(")")} variant="function" title="Close parenthesis">
          )
        </CalcButton>

        {["7", "8", "9"].map((number) => (
          <CalcButton key={number} onClick={() => onInsert(number)}>
            {number}
          </CalcButton>
        ))}
        <CalcButton onClick={() => onInsert("/")} variant="function" title="Divide">
          ÷
        </CalcButton>
        <CalcButton onClick={() => onInsert("*")} variant="function" title="Multiply">
          ×
        </CalcButton>

        {["4", "5", "6"].map((number) => (
          <CalcButton key={number} onClick={() => onInsert(number)}>
            {number}
          </CalcButton>
        ))}
        <CalcButton onClick={() => onInsert("-")} variant="function" title="Subtract">
          −
        </CalcButton>
        <CalcButton onClick={() => onInsert("+")} variant="function" title="Add">
          +
        </CalcButton>

        {["1", "2", "3"].map((number) => (
          <CalcButton key={number} onClick={() => onInsert(number)}>
            {number}
          </CalcButton>
        ))}
        <CalcButton onClick={onToggleSign} variant="function" title="Change sign">
          ±
        </CalcButton>
        <CalcButton onClick={() => onInsert(".")} variant="function" title="Decimal point">
          .
        </CalcButton>

        <CalcButton onClick={() => onInsert("0")} span={2}>
          0
        </CalcButton>
        <CalcButton onClick={() => onInsert("^")} variant="function" title="Power">
          xʸ
        </CalcButton>
        <CalcButton onClick={onEvaluate} variant="primary" span={2} title="Calculate">
          =
        </CalcButton>
      </div>
    </div>
  );
}
