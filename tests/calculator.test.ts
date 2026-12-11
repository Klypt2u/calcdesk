import assert from "node:assert/strict";
import test from "node:test";
import {
  CalculationError,
  calculate,
  convertUnit,
  evaluateForGraph,
  validateExpression,
} from "../lib/calculator/engine.ts";

test("standard arithmetic follows operator precedence", () => {
  assert.equal(calculate("2 + 3 * 4").numeric, 14);
  assert.equal(calculate("(2 + 3) * 4").numeric, 20);
  assert.equal(calculate("2^10").numeric, 1024);
});

test("trigonometry respects degree and radian modes", () => {
  assert.equal(calculate("sin(30)", "deg").numeric, 0.5);
  assert.equal(calculate("cos(60)", "deg").numeric, 0.5);
  assert.equal(calculate("sin(pi / 2)", "rad").numeric, 1);
  assert.equal(calculate("asin(1)", "deg").numeric, 90);
});

test("logarithms, roots and percentages work", () => {
  assert.equal(calculate("sqrt(16)").numeric, 4);
  assert.equal(calculate("log(100)").numeric, 2);
  assert.equal(calculate("ln(e)").numeric, 1);
  assert.equal(calculate("5%").numeric, 0.05);
  assert.equal(calculate("nCr(5, 2)").numeric, 10);
});

test("fractions are reported for rational results", () => {
  const result = calculate("1 / 3");
  assert.equal(result.exact, "1/3");
  assert.equal(calculate("2 / 4").exact, "1/2");
});

test("unsafe or unknown expressions are rejected", () => {
  assert.throws(() => validateExpression("import('fs')"), CalculationError);
  assert.throws(() => validateExpression("x = 2"), CalculationError);
  assert.throws(() => validateExpression("createUnit('x')"), CalculationError);
  assert.throws(() => validateExpression("2; 3"), CalculationError);
  assert.throws(() => validateExpression("x + 1"), CalculationError);
});

test("graph evaluation accepts x and rejects invalid functions", () => {
  assert.equal(evaluateForGraph("x^2", 3, "deg"), 9);
  assert.equal(evaluateForGraph("sin(x)", 0, "rad"), 0);
  assert.equal(evaluateForGraph("sqrt(x)", -1, "deg"), null);
});

test("unit conversion uses standard definitions", () => {
  assert.equal(convertUnit(1, "km", "m").value, 1000);
  assert.equal(convertUnit(0, "degC", "degF").value, 32);
  assert.equal(convertUnit(1, "hour", "min").value, 60);
});
