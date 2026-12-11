"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  Clock,
  Maximize2,
  Minimize2,
  Moon,
  Settings,
  Sun,
  X,
} from "lucide-react";
import BrandMark from "@/components/BrandMark";
import Display from "./Display";
import Keypad from "./Keypad";
import HistoryPanel, { type HistoryEntry } from "./HistoryPanel";
import {
  CalculationError,
  calculate,
  type AngleMode,
  type CalculationResult,
} from "@/lib/calculator/engine";

type Mode = "standard" | "scientific" | "graph" | "convert";

const SettingsDialog = dynamic(() => import("./SettingsDialog"), { ssr: false });
const GraphPanel = dynamic(() => import("./GraphPanel"), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-xs text-ink-400">Loading graph</div>,
});
const ConvertPanel = dynamic(() => import("./ConvertPanel"), {
  ssr: false,
  loading: () => <div className="p-8 text-center text-xs text-ink-400">Loading converter</div>,
});

const HISTORY_KEY = "calcdesk.history.v1";
const MEMORY_KEY = "calcdesk.memory.v1";
const THEME_KEY = "calcdesk.theme";
const ANGLE_KEY = "calcdesk.angle";

const MODES: Array<{ id: Mode; label: string }> = [
  { id: "standard", label: "Standard" },
  { id: "scientific", label: "Scientific" },
  { id: "graph", label: "Graph" },
  { id: "convert", label: "Convert" },
];

function readNumber(key: string): number {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) ? value : 0;
  } catch {
    return 0;
  }
}

export default function CalculatorApp() {
  const [mode, setMode] = useState<Mode>("scientific");
  const [expression, setExpression] = useState("");
  const [result, setResult] = useState<CalculationResult | null>(null);
  const [error, setError] = useState("");
  const [evaluated, setEvaluated] = useState(false);
  const [lastAnswer, setLastAnswer] = useState<number | null>(null);
  const [history, setHistory] = useState<HistoryEntry[]>([]);
  const [memory, setMemory] = useState(0);
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [angleMode, setAngleMode] = useState<AngleMode>("deg");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const hydrated = useRef(false);

  useEffect(() => {
    try {
      const storedHistory = localStorage.getItem(HISTORY_KEY);
      if (storedHistory) {
        const parsed = JSON.parse(storedHistory);
        if (Array.isArray(parsed)) setHistory(parsed.slice(0, 100));
      }
      setMemory(readNumber(MEMORY_KEY));
      const storedTheme = localStorage.getItem(THEME_KEY);
      if (storedTheme === "dark" || storedTheme === "light") setTheme(storedTheme);
      const storedAngle = localStorage.getItem(ANGLE_KEY);
      if (storedAngle === "deg" || storedAngle === "rad") setAngleMode(storedAngle);
    } catch {
      // Local storage can be unavailable in private browsing modes.
    }
    hydrated.current = true;
  }, []);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history.slice(0, 100)));
    } catch {
      // Ignore storage quota errors.
    }
  }, [history]);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem(MEMORY_KEY, String(memory));
    } catch {
      // Ignore storage quota errors.
    }
  }, [memory]);

  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
    if (hydrated.current) {
      try {
        localStorage.setItem(THEME_KEY, theme);
      } catch {
        // Ignore storage quota errors.
      }
    }
  }, [theme]);

  useEffect(() => {
    if (!hydrated.current) return;
    try {
      localStorage.setItem(ANGLE_KEY, angleMode);
    } catch {
      // Ignore storage quota errors.
    }
  }, [angleMode]);

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const preview = useMemo(() => {
    if (!expression.trim()) return null;
    try {
      return calculate(expression, angleMode);
    } catch {
      return null;
    }
  }, [expression, angleMode]);

  const shownResult = evaluated ? result : preview;

  const insert = useCallback(
    (value: string) => {
      setError("");
      setEvaluated(false);
      setExpression((current) => {
        if (evaluated && lastAnswer !== null) {
          if (/^[+\-*/^%]$/.test(value)) return `${lastAnswer}${value}`;
          return value;
        }
        return `${current}${value}`;
      });
    },
    [evaluated, lastAnswer],
  );

  const evaluate = useCallback(() => {
    if (!expression.trim()) return;
    try {
      const next = calculate(expression, angleMode);
      setResult(next);
      setError("");
      setEvaluated(true);
      if (next.numeric !== null) setLastAnswer(next.numeric);
      const entry: HistoryEntry = {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        expression: next.expression,
        result: next.display,
        at: Date.now(),
      };
      setHistory((current) => [entry, ...current].slice(0, 100));
    } catch (caught) {
      setError(caught instanceof CalculationError ? caught.message : "Invalid expression.");
      setEvaluated(false);
    }
  }, [expression, angleMode]);

  const clear = useCallback(() => {
    setExpression("");
    setResult(null);
    setError("");
    setEvaluated(false);
  }, []);

  const backspace = useCallback(() => {
    setExpression((current) => current.slice(0, -1));
    setError("");
    setEvaluated(false);
  }, []);

  const toggleSign = useCallback(() => {
    setError("");
    setEvaluated(false);
    setExpression((current) => {
      if (!current) return "-";
      if (current.startsWith("-(") && current.endsWith(")")) return current.slice(2, -1);
      return `-(${current})`;
    });
  }, []);

  const currentValue = useCallback((): number | null => {
    if (!expression.trim()) return lastAnswer;
    try {
      return calculate(expression, angleMode).numeric;
    } catch {
      return null;
    }
  }, [expression, angleMode, lastAnswer]);

  const memoryAdd = () => {
    const value = currentValue();
    if (value === null) {
      setError("Nothing to store in memory.");
      return;
    }
    setMemory((current) => Number((current + value).toPrecision(13)));
  };

  const memorySubtract = () => {
    const value = currentValue();
    if (value === null) {
      setError("Nothing to store in memory.");
      return;
    }
    setMemory((current) => Number((current - value).toPrecision(13)));
  };

  const recallMemory = () => {
    setError("");
    setEvaluated(false);
    setExpression((current) => `${current}${memory}`);
  };

  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen();
    } catch {
      setError("Full screen is not available in this browser.");
    }
  };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (settingsOpen || historyOpen) return;
      const target = event.target as HTMLElement | null;
      if (target && ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName)) return;
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      if (/^[0-9.+\-*/^%()!]$/.test(event.key)) {
        event.preventDefault();
        insert(event.key);
      } else if (event.key === "Enter" || event.key === "=") {
        event.preventDefault();
        evaluate();
      } else if (event.key === "Backspace") {
        event.preventDefault();
        backspace();
      } else if (event.key === "Escape") {
        event.preventDefault();
        clear();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [settingsOpen, historyOpen, insert, evaluate, backspace, clear]);

  const selectHistory = (entry: HistoryEntry) => {
    setExpression(entry.expression);
    setEvaluated(false);
    setError("");
    setHistoryOpen(false);
    if (mode === "graph" || mode === "convert") setMode("scientific");
  };

  return (
    <div className="min-h-dvh bg-[var(--page)]">
      <header className="border-b border-[var(--line)] bg-[var(--panel)]">
        <div className="mx-auto flex h-14 w-full max-w-[980px] items-center gap-3 px-3 sm:px-4">
          <Link href="/" className="focus-ring flex items-center gap-2.5 rounded-[3px]" aria-label="CalcDesk calculator">
            <BrandMark />
            <span className="text-[15px] font-semibold tracking-[-0.01em] text-ink-900 dark:text-ink-50">
              CalcDesk
            </span>
          </Link>
          <span className="hidden h-4 w-px bg-[var(--line)] sm:block" />
          <span className="hidden text-[11px] font-medium text-ink-500 dark:text-ink-400 sm:block">
            Scientific calculator
          </span>

          <div className="ml-auto flex items-center gap-1">
            <div className="mr-1 hidden items-center rounded-[3px] border border-ink-200 p-0.5 dark:border-ink-700 sm:flex">
              {(["deg", "rad"] as AngleMode[]).map((unit) => (
                <button
                  key={unit}
                  type="button"
                  onClick={() => setAngleMode(unit)}
                  className={`focus-ring rounded-[2px] px-2 py-1 text-[10px] font-semibold uppercase ${
                    angleMode === unit
                      ? "bg-navy-900 text-white dark:bg-navy-600"
                      : "text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800"
                  }`}
                  aria-pressed={angleMode === unit}
                >
                  {unit}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setHistoryOpen(true)}
              className="focus-ring rounded-[3px] p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100 lg:hidden"
              title="Open history"
              aria-label="Open history"
            >
              <Clock size={17} strokeWidth={1.8} />
            </button>
            <button
              type="button"
              onClick={() => setTheme(theme === "dark" ? "light" : "dark")}
              className="focus-ring rounded-[3px] p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
              title={theme === "dark" ? "Use light theme" : "Use dark theme"}
              aria-label={theme === "dark" ? "Use light theme" : "Use dark theme"}
            >
              {theme === "dark" ? <Sun size={17} strokeWidth={1.8} /> : <Moon size={17} strokeWidth={1.8} />}
            </button>
            <button
              type="button"
              onClick={toggleFullscreen}
              className="focus-ring hidden rounded-[3px] p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100 sm:block"
              title={isFullscreen ? "Exit full screen" : "Full screen"}
              aria-label={isFullscreen ? "Exit full screen" : "Full screen"}
            >
              {isFullscreen ? <Minimize2 size={17} strokeWidth={1.8} /> : <Maximize2 size={17} strokeWidth={1.8} />}
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen(true)}
              className="focus-ring rounded-[3px] p-2 text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
              title="Settings"
              aria-label="Settings"
            >
              <Settings size={17} strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-[980px] px-2.5 py-3 sm:px-4 sm:py-4">
        <div className="grid items-start gap-3 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section className="panel overflow-hidden rounded-[5px]">
            <div className="flex h-11 items-center border-b border-[var(--line)] px-1.5">
              <div className="scrollbar-thin flex w-full items-center gap-0.5 overflow-x-auto">
                {MODES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    className={`focus-ring shrink-0 rounded-[3px] px-2.5 py-1.5 text-[11px] font-medium transition-colors ${
                      mode === item.id
                        ? "bg-ink-100 text-ink-900 dark:bg-ink-800 dark:text-ink-50"
                        : "text-ink-500 hover:bg-ink-50 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800/60 dark:hover:text-ink-100"
                    }`}
                    aria-pressed={mode === item.id}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="ml-2 hidden shrink-0 items-center gap-1.5 text-[10px] text-ink-400 dark:text-ink-500 sm:flex">
                {mode === "graph" ? "Function plot" : mode === "convert" ? "Unit conversion" : "Expression"}
              </div>
            </div>

            {mode === "graph" ? (
              <GraphPanel angleMode={angleMode} />
            ) : mode === "convert" ? (
              <ConvertPanel />
            ) : (
              <>
                <Display
                  expression={expression}
                  onChange={(value) => {
                    setExpression(value);
                    setError("");
                    setEvaluated(false);
                  }}
                  onEvaluate={evaluate}
                  onClear={clear}
                  onBackspace={backspace}
                  result={shownResult}
                  error={error}
                  angleMode={angleMode}
                  memoryActive={memory !== 0}
                  evaluated={evaluated}
                />
                <div className="border-t border-[var(--line)] bg-[var(--panel-muted)] p-2.5 sm:p-3">
                  <Keypad
                    scientific={mode === "scientific"}
                    onInsert={insert}
                    onEvaluate={evaluate}
                    onClear={clear}
                    onBackspace={backspace}
                    onToggleSign={toggleSign}
                    memoryValue={memory}
                    onMemoryClear={() => setMemory(0)}
                    onMemoryRecall={recallMemory}
                    onMemoryAdd={memoryAdd}
                    onMemorySubtract={memorySubtract}
                  />
                </div>
              </>
            )}
          </section>

          <div className="hidden lg:block">
            <HistoryPanel
              history={history}
              onSelect={selectHistory}
              onClear={() => setHistory([])}
              memoryValue={memory}
              onRecallMemory={recallMemory}
              onClearMemory={() => setMemory(0)}
            />
            <div className="mt-3 rounded-[5px] border border-[var(--line)] bg-[var(--panel)] px-3 py-2.5">
              <div className="flex items-center justify-between text-[10px] text-ink-400 dark:text-ink-500">
                <span>Keyboard</span>
                <span className="font-mono">Enter · Esc · ⌫</span>
              </div>
              <p className="mt-1 text-[10px] leading-4 text-ink-400 dark:text-ink-500">
                Calculations run on this device. No account is required.
              </p>
            </div>
          </div>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-[10px] text-ink-400 dark:text-ink-500">
          <span>All calculations are processed locally.</span>
          <span className="flex items-center gap-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#4d7c5b]" />
            Offline ready
          </span>
        </div>
      </main>

      {historyOpen && (
        <div className="fixed inset-0 z-40 flex items-end justify-center bg-ink-950/35 p-0 sm:items-center sm:p-4" role="dialog" aria-modal="true" aria-label="Calculation history">
          <button
            type="button"
            aria-label="Close history"
            className="absolute inset-0 cursor-default"
            onClick={() => setHistoryOpen(false)}
          />
          <div className="fade-in relative z-10 max-h-[85dvh] w-full max-w-[420px] overflow-y-auto rounded-t-[6px] bg-[var(--panel)] sm:rounded-[5px]">
            <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2">
              <span className="text-xs font-semibold text-ink-800 dark:text-ink-100">Calculation history</span>
              <button
                type="button"
                onClick={() => setHistoryOpen(false)}
                className="focus-ring rounded-[3px] p-1.5 text-ink-500 hover:bg-ink-100 dark:text-ink-400 dark:hover:bg-ink-800"
                aria-label="Close history"
              >
                <X size={15} />
              </button>
            </div>
            <HistoryPanel
              history={history}
              onSelect={selectHistory}
              onClear={() => setHistory([])}
              memoryValue={memory}
              onRecallMemory={recallMemory}
              onClearMemory={() => setMemory(0)}
            />
          </div>
        </div>
      )}

      {settingsOpen && (
        <SettingsDialog
          open
          onClose={() => setSettingsOpen(false)}
          theme={theme}
          onThemeChange={setTheme}
          angleMode={angleMode}
          onAngleModeChange={setAngleMode}
        />
      )}
    </div>
  );
}
