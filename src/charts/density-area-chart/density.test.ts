import { expect, test } from "vitest";
import { densityAt, densityCurve, silvermanBandwidth } from "./density";

const curve = [
  { x: 0, y: 0 },
  { x: 10, y: 100 },
  { x: 20, y: 50 },
];

test("densityAt interpolates between samples", () => {
  expect(densityAt(curve, 5)).toBe(50);
  expect(densityAt(curve, 10)).toBe(100);
  expect(densityAt(curve, 15)).toBe(75);
});

test("densityAt is undefined outside the curve", () => {
  expect(densityAt(curve, -1)).toBeUndefined();
  expect(densityAt(curve, 21)).toBeUndefined();
  expect(densityAt([], 1)).toBeUndefined();
});

test("a densityCurve peaks at 100 and densityAt agrees with it", () => {
  const values = Array.from({ length: 200 }, (_, i) => 10 + Math.sin(i) * 3 + i * 0.01);
  const points = densityCurve(values);
  const peak = points.reduce((a, b) => (b.y > a.y ? b : a));
  expect(peak.y).toBeCloseTo(100);
  expect(densityAt(points, peak.x)).toBeCloseTo(100);
});

test("a heavily tied sample still gets a curve", () => {
  // Over half the values are 0, so the interquartile range is 0.
  const values = [...Array(60).fill(0), ...Array.from({ length: 12 }, (_, i) => i + 1)];
  expect(silvermanBandwidth(values)).toBeGreaterThan(0);
  const points = densityCurve(values);
  expect(points.length).toBeGreaterThan(0);
  expect(Math.max(...points.map((p) => p.y))).toBeCloseTo(100);
});

test("a sample with no spread has no curve", () => {
  expect(densityCurve([5, 5, 5, 5])).toEqual([]);
  expect(densityCurve([5])).toEqual([]);
  expect(densityCurve([])).toEqual([]);
});

test("densityCurve ignores non-finite samples instead of dropping the curve", () => {
  const values = [1, 2, 2, 3, 3, 3, 4, 4, 5, 8];
  expect(densityCurve([...values, NaN, Infinity, -Infinity])).toEqual(densityCurve(values));
  expect(densityCurve([NaN, Infinity])).toEqual([]);
});
