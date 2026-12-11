"use client";

import { useMemo, useState } from "react";
import { Minus, Plus, RotateCcw } from "lucide-react";
import { evaluateForGraph, type AngleMode } from "@/lib/calculator/engine";

type GraphPanelProps = {
  angleMode: AngleMode;
};

type GraphSeries = {
  expression: string;
  color: string;
  values: Array<number | null>;
};

const WIDTH = 820;
const HEIGHT = 460;
const SAMPLES = 520;

function niceStep(range: number): number {
  const rough = range / 8;
  const power = 10 ** Math.floor(Math.log10(Math.abs(rough || 1)));
  const fraction = rough / power;
  const nice = fraction < 1.5 ? 1 : fraction < 3 ? 2 : fraction < 7 ? 5 : 10;
  return nice * power;
}

function formatTick(value: number): string {
  if (Math.abs(value) < 1e-10) return "0";
  if (Math.abs(value) >= 10000 || Math.abs(value) < 0.001) {
    return value.toExponential(1).replace("e+", "e");
  }
  return Number(value.toPrecision(5)).toString();
}

function makePath(values: Array<number | null>, xMin: number, yMin: number, xSpan: number, ySpan: number) {
  let path = "";
  let drawing = false;
  const step = xSpan / (SAMPLES - 1);
  for (let index = 0; index < values.length; index += 1) {
    const value = values[index];
    if (value === null) {
      drawing = false;
      continue;
    }
    const x = ((xMin + index * step - xMin) / xSpan) * WIDTH;
    const y = HEIGHT - ((value - yMin) / ySpan) * HEIGHT;
    if (y < -HEIGHT * 2 || y > HEIGHT * 3) {
      drawing = false;
      continue;
    }
    path += `${drawing ? "L" : "M"}${x.toFixed(2)},${y.toFixed(2)} `;
    drawing = true;
  }
  return path.trim();
}

export default function GraphPanel({ angleMode }: GraphPanelProps) {
  const [first, setFirst] = useState("sin(x)");
  const [second, setSecond] = useState("");
  const [center, setCenter] = useState(0);
  const [span, setSpan] = useState(20);
  const [showSecond, setShowSecond] = useState(false);

  const xMin = center - span / 2;
  const xMax = center + span / 2;

  const graph = useMemo(() => {
    const step = span / (SAMPLES - 1);
    const xs = Array.from({ length: SAMPLES }, (_, index) => xMin + index * step);
    const series: GraphSeries[] = [];

    const addSeries = (expression: string, color: string) => {
      if (!expression.trim()) return;
      const values = xs.map((x) => evaluateForGraph(expression, x, angleMode));
      series.push({ expression, color, values });
    };

    addSeries(first, "#2e4d78");
    if (showSecond) addSeries(second, "#8a5a3a");

    const finite = series.flatMap((item) => item.values.filter((value): value is number => value !== null));
    finite.sort((a, b) => a - b);
    let yMin = -10;
    let yMax = 10;
    if (finite.length > 0) {
      const trim = finite.length > 40 ? Math.floor(finite.length * 0.02) : 0;
      yMin = finite[trim];
      yMax = finite[finite.length - 1 - trim];
      if (yMax - yMin < 1e-9) {
        yMin -= 1;
        yMax += 1;
      }
      const padding = (yMax - yMin) * 0.12;
      yMin -= padding;
      yMax += padding;
    }
    return { xs, series, yMin, yMax };
  }, [first, second, showSecond, angleMode, xMin, span]);

  const ySpan = graph.yMax - graph.yMin;
  const xTicks = useMemo(() => {
    const step = niceStep(span);
    const start = Math.ceil(xMin / step) * step;
    const ticks: number[] = [];
    for (let value = start; value <= xMax + step * 0.01; value += step) {
      if (ticks.length > 40) break;
      ticks.push(value);
    }
    return ticks;
  }, [span, xMin, xMax]);
  const yTicks = useMemo(() => {
    const step = niceStep(ySpan);
    const start = Math.ceil(graph.yMin / step) * step;
    const ticks: number[] = [];
    for (let value = start; value <= graph.yMax + step * 0.01; value += step) {
      if (ticks.length > 40) break;
      ticks.push(value);
    }
    return ticks;
  }, [graph.yMin, graph.yMax, ySpan]);

  const xToPixel = (x: number) => ((x - xMin) / span) * WIDTH;
  const yToPixel = (y: number) => HEIGHT - ((y - graph.yMin) / ySpan) * HEIGHT;

  return (
    <div className="p-3 sm:p-4">
      <div className="mb-3 space-y-2">
        <label className="flex items-center gap-2">
          <span className="w-14 shrink-0 rounded-[3px] bg-navy-900 px-2 py-1.5 text-center font-mono text-xs text-white dark:bg-navy-700">
            f(x) =
          </span>
          <input
            value={first}
            onChange={(event) => setFirst(event.target.value)}
            placeholder="sin(x)"
            spellCheck={false}
            aria-label="First graph expression"
            className="focus-ring min-w-0 flex-1 rounded-[3px] border border-ink-200 bg-white px-3 py-1.5 font-mono text-sm text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
          />
        </label>
        {showSecond ? (
          <label className="flex items-center gap-2">
            <span className="w-14 shrink-0 rounded-[3px] bg-[#8a5a3a] px-2 py-1.5 text-center font-mono text-xs text-white">
              g(x) =
            </span>
            <input
              value={second}
              onChange={(event) => setSecond(event.target.value)}
              placeholder="cos(x)"
              spellCheck={false}
              aria-label="Second graph expression"
              className="focus-ring min-w-0 flex-1 rounded-[3px] border border-ink-200 bg-white px-3 py-1.5 font-mono text-sm text-ink-900 dark:border-ink-700 dark:bg-ink-900 dark:text-ink-100"
            />
            <button
              type="button"
              onClick={() => {
                setShowSecond(false);
                setSecond("");
              }}
              className="focus-ring rounded-[3px] border border-ink-200 px-2 py-1.5 text-[10px] font-medium text-ink-500 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-400 dark:hover:bg-ink-800"
            >
              Remove
            </button>
          </label>
        ) : (
          <button
            type="button"
            onClick={() => setShowSecond(true)}
            className="focus-ring text-[11px] font-medium text-navy-700 hover:underline dark:text-[#a9c4e2]"
          >
            Add a second function
          </button>
        )}
      </div>

      <div className="relative overflow-hidden rounded-[3px] border border-ink-200 bg-white dark:border-ink-700 dark:bg-[#11161c]">
        <svg
          viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
          className="block h-auto w-full"
          role="img"
          aria-label="Function graph"
        >
          <rect width={WIDTH} height={HEIGHT} fill="transparent" />
          {xTicks.map((tick) => (
            <line
              key={`vx-${tick}`}
              x1={xToPixel(tick)}
              x2={xToPixel(tick)}
              y1={0}
              y2={HEIGHT}
              stroke="currentColor"
              className="text-ink-100 dark:text-ink-800"
              strokeWidth={1}
            />
          ))}
          {yTicks.map((tick) => (
            <line
              key={`vy-${tick}`}
              x1={0}
              x2={WIDTH}
              y1={yToPixel(tick)}
              y2={yToPixel(tick)}
              stroke="currentColor"
              className="text-ink-100 dark:text-ink-800"
              strokeWidth={1}
            />
          ))}

          {graph.yMin <= 0 && graph.yMax >= 0 && (
            <line
              x1={0}
              x2={WIDTH}
              y1={yToPixel(0)}
              y2={yToPixel(0)}
              stroke="currentColor"
              className="text-ink-400 dark:text-ink-500"
              strokeWidth={1.3}
            />
          )}
          {xMin <= 0 && xMax >= 0 && (
            <line
              x1={xToPixel(0)}
              x2={xToPixel(0)}
              y1={0}
              y2={HEIGHT}
              stroke="currentColor"
              className="text-ink-400 dark:text-ink-500"
              strokeWidth={1.3}
            />
          )}

          {xTicks.map((tick) => {
            const px = xToPixel(tick);
            return (
              <g key={`tx-${tick}`}>
                <line
                  x1={px}
                  x2={px}
                  y1={yToPixel(0) - 3}
                  y2={yToPixel(0) + 3}
                  stroke="currentColor"
                  className="text-ink-500"
                />
                <text
                  x={px + 3}
                  y={Math.min(HEIGHT - 5, Math.max(12, yToPixel(0) + 13))}
                  fontSize={10}
                  fill="currentColor"
                  className="text-ink-500 dark:text-ink-400"
                >
                  {formatTick(tick)}
                </text>
              </g>
            );
          })}
          {yTicks.map((tick) => {
            const py = yToPixel(tick);
            return (
              <g key={`ty-${tick}`}>
                <line
                  x1={xToPixel(0) - 3}
                  x2={xToPixel(0) + 3}
                  y1={py}
                  y2={py}
                  stroke="currentColor"
                  className="text-ink-500"
                />
                <text
                  x={Math.min(WIDTH - 8, Math.max(5, xToPixel(0) - 5))}
                  y={py - 4}
                  textAnchor="end"
                  fontSize={10}
                  fill="currentColor"
                  className="text-ink-500 dark:text-ink-400"
                >
                  {formatTick(tick)}
                </text>
              </g>
            );
          })}

          {graph.series.map((series) => (
            <path
              key={series.color}
              d={makePath(series.values, xMin, graph.yMin, span, ySpan)}
              fill="none"
              stroke={series.color}
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          ))}
        </svg>

        <div className="pointer-events-none absolute left-2 top-2 flex gap-3 bg-white/90 px-2 py-1 text-[10px] font-medium text-ink-600 dark:bg-[#11161c]/90 dark:text-ink-300">
          {graph.series.map((series) => (
            <span key={series.color} className="flex items-center gap-1">
              <span className="h-0.5 w-3" style={{ backgroundColor: series.color }} />
              {series.expression}
            </span>
          ))}
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => setSpan((value) => Math.max(0.1, value * 0.75))}
          className="focus-ring flex items-center gap-1 rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[11px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
        >
          <Plus size={13} /> Zoom in
        </button>
        <button
          type="button"
          onClick={() => setSpan((value) => Math.min(1e6, value * 1.333))}
          className="focus-ring flex items-center gap-1 rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[11px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
        >
          <Minus size={13} /> Zoom out
        </button>
        <button
          type="button"
          onClick={() => {
            setCenter(0);
            setSpan(20);
          }}
          className="focus-ring flex items-center gap-1 rounded-[3px] border border-ink-200 px-2.5 py-1.5 text-[11px] font-medium text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
        >
          <RotateCcw size={13} /> Reset
        </button>
        <div className="ml-auto flex items-center gap-1">
          <button
            type="button"
            onClick={() => setCenter((value) => value - span * 0.2)}
            className="focus-ring rounded-[3px] border border-ink-200 px-2 py-1.5 text-[11px] text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            aria-label="Pan left"
          >
            ←
          </button>
          <button
            type="button"
            onClick={() => setCenter((value) => value + span * 0.2)}
            className="focus-ring rounded-[3px] border border-ink-200 px-2 py-1.5 text-[11px] text-ink-600 hover:bg-ink-50 dark:border-ink-700 dark:text-ink-300 dark:hover:bg-ink-800"
            aria-label="Pan right"
          >
            →
          </button>
        </div>
        <span className="ml-1 text-[10px] text-ink-400 dark:text-ink-500">
          x from {formatTick(xMin)} to {formatTick(xMax)}
        </span>
      </div>
    </div>
  );
}
