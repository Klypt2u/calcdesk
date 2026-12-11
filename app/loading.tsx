export default function Loading() {
  return (
    <div className="loading-screen">
      <div className="flex items-center gap-3 text-ink-700 dark:text-ink-300">
        <div className="flex h-9 w-9 items-center justify-center rounded border border-navy-800 bg-navy-900 text-sm font-semibold text-white">
          C
        </div>
        <div>
          <div className="text-sm font-semibold text-ink-900 dark:text-ink-100">CalcDesk</div>
          <div className="text-xs text-ink-500 dark:text-ink-400">Preparing calculator</div>
        </div>
      </div>
    </div>
  );
}
