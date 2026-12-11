import { all, create, type MathJsInstance } from "mathjs";

export type AngleMode = "deg" | "rad";

const math: MathJsInstance = create(all, { number: "number", precision: 14 });

const CONSTANTS: Record<string, number> = {
  pi: Math.PI,
  e: Math.E,
  tau: Math.PI * 2,
  phi: (1 + Math.sqrt(5)) / 2,
};

const FUNCTION_NAMES = [
  "sin",
  "cos",
  "tan",
  "asin",
  "acos",
  "atan",
  "sinh",
  "cosh",
  "tanh",
  "asinh",
  "acosh",
  "atanh",
  "sqrt",
  "cbrt",
  "abs",
  "ln",
  "log",
  "log10",
  "log2",
  "exp",
  "floor",
  "ceil",
  "round",
  "min",
  "max",
  "sign",
  "gcd",
  "lcm",
  "mod",
  "pow",
  "factorial",
  "nCr",
  "nPr",
] as const;

const ALLOWED_WORDS = new Set<string>([
  ...FUNCTION_NAMES.map((name) => name.toLowerCase()),
  ...Object.keys(CONSTANTS),
  "x",
]);

const FORBIDDEN_CHARS = /[=[\]{};"'<>`\\$#@&|~:]/;
const IDENTIFIER = /[A-Za-z_][A-Za-z0-9_]*/g;

export class CalculationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "CalculationError";
  }
}

export function normaliseExpression(input: string): string {
  return input
    .replace(/×/g, "*")
    .replace(/÷/g, "/")
    .replace(/−/g, "-")
    .replace(/π/g, "pi")
    .replace(/√/g, "sqrt")
    .replace(/,/g, ",")
    .trim();
}

export function validateExpression(input: string, allowVariable = false): string {
  const expression = normaliseExpression(input);
  if (!expression) throw new CalculationError("Enter an expression.");
  if (expression.length > 500) throw new CalculationError("Expression is too long.");
  if (FORBIDDEN_CHARS.test(expression)) {
    throw new CalculationError("This expression contains unsupported characters.");
  }

  const identifiers = expression.match(IDENTIFIER) ?? [];
  for (const word of identifiers) {
    const lower = word.toLowerCase();
    if (!ALLOWED_WORDS.has(lower)) {
      throw new CalculationError(`Unknown name: ${word}`);
    }
    if (lower === "x" && !allowVariable) {
      throw new CalculationError("x is only available in the graph view.");
    }
  }
  return expression;
}

function toRadians(value: number, angleMode: AngleMode): number {
  return angleMode === "deg" ? (value * Math.PI) / 180 : value;
}

function fromRadians(value: number, angleMode: AngleMode): number {
  return angleMode === "deg" ? (value * 180) / Math.PI : value;
}

function buildScope(angleMode: AngleMode, x?: number): Record<string, unknown> {
  const scope: Record<string, unknown> = { ...CONSTANTS };
  if (typeof x === "number") scope.x = x;

  scope.sin = (value: number) => math.sin(toRadians(value, angleMode));
  scope.cos = (value: number) => math.cos(toRadians(value, angleMode));
  scope.tan = (value: number) => math.tan(toRadians(value, angleMode));
  scope.asin = (value: number) => fromRadians(Math.asin(value), angleMode);
  scope.acos = (value: number) => fromRadians(Math.acos(value), angleMode);
  scope.atan = (value: number) => fromRadians(Math.atan(value), angleMode);
  scope.sinh = (value: number) => Math.sinh(value);
  scope.cosh = (value: number) => Math.cosh(value);
  scope.tanh = (value: number) => Math.tanh(value);
  scope.asinh = (value: number) => Math.asinh(value);
  scope.acosh = (value: number) => Math.acosh(value);
  scope.atanh = (value: number) => Math.atanh(value);
  scope.sqrt = (value: number) => Math.sqrt(value);
  scope.cbrt = (value: number) => Math.cbrt(value);
  scope.abs = (value: number) => Math.abs(value);
  scope.ln = (value: number) => Math.log(value);
  scope.log = (value: number, base?: number) =>
    base === undefined ? Math.log10(value) : Math.log(value) / Math.log(base);
  scope.log10 = (value: number) => Math.log10(value);
  scope.log2 = (value: number) => Math.log2(value);
  scope.exp = (value: number) => Math.exp(value);
  scope.floor = (value: number) => Math.floor(value);
  scope.ceil = (value: number) => Math.ceil(value);
  scope.round = (value: number, digits = 0) => {
    const factor = 10 ** digits;
    return Math.round(value * factor) / factor;
  };
  scope.min = (...values: number[]) => Math.min(...values);
  scope.max = (...values: number[]) => Math.max(...values);
  scope.sign = (value: number) => Math.sign(value);
  scope.gcd = (...values: number[]) =>
    values.map(Math.abs).reduce((a, b) => {
      while (b) [a, b] = [b, a % b];
      return a;
    });
  scope.lcm = (...values: number[]) =>
    values.map(Math.abs).reduce((a, b) => (a && b ? Math.abs(a * b) / (scope.gcd as (a: number, b: number) => number)(a, b) : 0));
  scope.mod = (a: number, b: number) => a % b;
  scope.pow = (a: number, b: number) => a ** b;
  scope.factorial = (value: number) => math.factorial(value);
  scope.nCr = (n: number, r: number) => math.combinations(n, r);
  scope.nPr = (n: number, r: number) => math.permutations(n, r);
  return scope;
}

export type CalculationResult = {
  expression: string;
  numeric: number | null;
  display: string;
  exact?: string;
};

function tidy(value: number): number {
  if (!Number.isFinite(value)) return value;
  if (Math.abs(value) < 1e-13) return 0;
  return Number(value.toPrecision(13));
}

export function approximateFraction(value: number): string | undefined {
  if (!Number.isFinite(value) || Number.isInteger(value)) return undefined;
  if (Math.abs(value) > 1e9) return undefined;
  const sign = value < 0 ? -1 : 1;
  const target = Math.abs(value);
  let h1 = 1;
  let h0 = 0;
  let k1 = 0;
  let k0 = 1;
  let b = target;
  for (let i = 0; i < 24; i += 1) {
    const a = Math.floor(b);
    const h2 = a * h1 + h0;
    const k2 = a * k1 + k0;
    if (k2 > 10000 || h2 > 100000) break;
    h0 = h1;
    h1 = h2;
    k0 = k1;
    k1 = k2;
    if (Math.abs(target - h1 / k1) < 1e-10) break;
    const denominator = b - a;
    if (denominator < 1e-12) break;
    b = 1 / denominator;
  }
  if (k1 > 0 && k1 !== 1 && Math.abs(target - h1 / k1) < 1e-9) {
    return `${sign < 0 ? "-" : ""}${h1}/${k1}`;
  }
  return undefined;
}

export function formatNumber(value: number): string {
  if (Number.isNaN(value)) return "Undefined";
  if (!Number.isFinite(value)) return value > 0 ? "Infinity" : "-Infinity";
  const tidyValue = tidy(value);
  if (Math.abs(tidyValue) >= 1e12 || (Math.abs(tidyValue) < 1e-9 && tidyValue !== 0)) {
    return tidyValue.toExponential(8).replace(/\.?0+e/, "e");
  }
  return new Intl.NumberFormat("en-US", {
    maximumFractionDigits: 12,
    useGrouping: false,
  }).format(tidyValue);
}

export function calculate(input: string, angleMode: AngleMode = "deg"): CalculationResult {
  const expression = validateExpression(input);
  try {
    const raw = math.evaluate(expression, buildScope(angleMode));
    if (typeof raw === "number") {
      const value = tidy(raw);
      return {
        expression,
        numeric: Number.isFinite(value) ? value : null,
        display: formatNumber(value),
        exact: approximateFraction(value),
      };
    }
    if (raw && typeof raw === "object" && "re" in raw && "im" in raw) {
      const complex = raw as { re: number; im: number };
      const imaginary = `${formatNumber(Math.abs(complex.im))}i`;
      return {
        expression,
        numeric: null,
        display: `${formatNumber(complex.re)} ${complex.im < 0 ? "-" : "+"} ${imaginary}`,
      };
    }
    return { expression, numeric: null, display: math.format(raw, { precision: 12 }) };
  } catch (error) {
    const message = error instanceof Error ? error.message : "Invalid expression.";
    throw new CalculationError(message.replace(/^Error: /, ""));
  }
}

export function evaluateForGraph(
  input: string,
  x: number,
  angleMode: AngleMode,
): number | null {
  const expression = validateExpression(input, true);
  try {
    const result = math.evaluate(expression, buildScope(angleMode, x));
    if (typeof result !== "number" || !Number.isFinite(result)) return null;
    return result;
  } catch {
    return null;
  }
}

export type UnitCategory = {
  label: string;
  units: { label: string; value: string }[];
};

export const UNIT_CATEGORIES: Record<string, UnitCategory> = {
  length: {
    label: "Length",
    units: [
      { label: "Meters", value: "m" },
      { label: "Kilometers", value: "km" },
      { label: "Centimeters", value: "cm" },
      { label: "Millimeters", value: "mm" },
      { label: "Miles", value: "mi" },
      { label: "Yards", value: "yd" },
      { label: "Feet", value: "ft" },
      { label: "Inches", value: "inch" },
    ],
  },
  mass: {
    label: "Mass",
    units: [
      { label: "Kilograms", value: "kg" },
      { label: "Grams", value: "g" },
      { label: "Milligrams", value: "mg" },
      { label: "Pounds", value: "lb" },
      { label: "Ounces", value: "oz" },
      { label: "Metric tons", value: "tonne" },
    ],
  },
  temperature: {
    label: "Temperature",
    units: [
      { label: "Celsius", value: "degC" },
      { label: "Fahrenheit", value: "degF" },
      { label: "Kelvin", value: "K" },
    ],
  },
  area: {
    label: "Area",
    units: [
      { label: "Square meters", value: "m^2" },
      { label: "Square kilometers", value: "km^2" },
      { label: "Square feet", value: "ft^2" },
      { label: "Square miles", value: "mi^2" },
      { label: "Acres", value: "acre" },
      { label: "Hectares", value: "hectare" },
    ],
  },
  volume: {
    label: "Volume",
    units: [
      { label: "Liters", value: "L" },
      { label: "Milliliters", value: "mL" },
      { label: "Cubic meters", value: "m^3" },
      { label: "Gallons (US)", value: "gallon" },
      { label: "Cups (US)", value: "cup" },
      { label: "Fluid ounces (US)", value: "floz" },
    ],
  },
  speed: {
    label: "Speed",
    units: [
      { label: "Meters per second", value: "m/s" },
      { label: "Kilometers per hour", value: "km/h" },
      { label: "Miles per hour", value: "mi/h" },
      { label: "Knots", value: "knot" },
    ],
  },
  time: {
    label: "Time",
    units: [
      { label: "Seconds", value: "s" },
      { label: "Minutes", value: "min" },
      { label: "Hours", value: "hour" },
      { label: "Days", value: "day" },
      { label: "Weeks", value: "week" },
    ],
  },
  data: {
    label: "Data",
    units: [
      { label: "Bytes", value: "B" },
      { label: "Kilobytes", value: "kB" },
      { label: "Megabytes", value: "MB" },
      { label: "Gigabytes", value: "GB" },
      { label: "Terabytes", value: "TB" },
    ],
  },
};

export function convertUnit(
  value: number,
  from: string,
  to: string,
): { value: number; display: string } {
  if (!Number.isFinite(value)) throw new CalculationError("Enter a valid number.");
  const allowed = Object.values(UNIT_CATEGORIES).flatMap((category) =>
    category.units.map((unit) => unit.value),
  );
  if (!allowed.includes(from) || !allowed.includes(to)) {
    throw new CalculationError("Unsupported unit.");
  }
  const converted = math.unit(value, from).to(to).toNumber();
  return { value: converted, display: formatNumber(converted) };
}
