"use client";

import { Clock, Trash2 } from "lucide-react";

export type HistoryEntry = {
  id: string;
  expression: string;
  result: string;
  at: number;
};

type HistoryPanelProps = {
  history: HistoryEntry[];
  onSelect: (entry: HistoryEntry) => void;
  onClear: () => void;
  memoryValue: number;
  onRecallMemory: () => void;
  onClearMemory: () => void;
};

export default function HistoryPanel({
  history,
  onSelect,
  onClear,
  memoryValue,
  onRecallMemory,
  onClearMemory,
}: HistoryPanelProps) {
  return (
    <aside className="panel rounded-[5px]">
      <div className="flex h-11 items-center justify-between border-b border-[var(--line)] px-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-ink-700 dark:text-ink-200">
          <Clock size={14} strokeWidth={1.8} />
          History
        </div>
        {history.length > 0 && (
          <button
            type="button"
            onClick={onClear}
            className="focus-ring flex items-center gap-1 rounded-[3px] px-1.5 py-1 text-[10px] font-medium text-ink-500 hover:bg-ink-100 hover:text-ink-800 dark:text-ink-400 dark:hover:bg-ink-800 dark:hover:text-ink-100"
          >
            <Trash2 size={12} strokeWidth={1.8} />
            Clear
          </button>
        )}
      </div>

      <div className="scrollbar-thin max-h-[360px] overflow-y-auto">
        {history.length === 0 ? (
          <div className="px-4 py-8 text-center">
            <Clock size={20} className="mx-auto mb-2 text-ink-300 dark:text-ink-600" strokeWidth={1.5} />
            <p className="text-xs font-medium text-ink-600 dark:text-ink-300">No calculations yet</p>
            <p className="mt-1 text-[11px] leading-5 text-ink-400 dark:text-ink-500">
              Finished calculations appear here. History stays on this device.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-[var(--line)]">
            {history.map((entry) => (
              <li key={entry.id}>
                <button
                  type="button"
                  onClick={() => onSelect(entry)}
                  className="focus-ring block w-full px-3 py-2.5 text-left hover:bg-ink-50 dark:hover:bg-ink-800/60"
                  title="Use this calculation"
                >
                  <span className="block truncate font-mono text-[11px] text-ink-500 dark:text-ink-400">
                    {entry.expression}
                  </span>
                  <span className="mt-0.5 block truncate text-right text-sm font-medium text-ink-900 dark:text-ink-100">
                    {entry.result}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="border-t border-[var(--line)] px-3 py-2.5">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="text-[10px] font-medium uppercase tracking-wide text-ink-400 dark:text-ink-500">
              Memory
            </div>
            <div className="truncate font-mono text-sm text-ink-800 dark:text-ink-200">
              {memoryValue}
            </div>
          </div>
          <div className="flex gap-1">
            <button
              type="button"
              onClick={onRecallMemory}
              className="focus-ring rounded-[3px] border border-ink-200 px-2 py-1 text-[10px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            >
              Recall
            </button>
            <button
              type="button"
              onClick={onClearMemory}
              className="focus-ring rounded-[3px] border border-ink-200 px-2 py-1 text-[10px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            >
              Clear
            </button>
          </div>
        </div>
        <p className="mt-2 text-[10px] leading-4 text-ink-400 dark:text-ink-500">
          Calculation history is available offline.
        </p>
      </div>
    </aside>
  );
}
