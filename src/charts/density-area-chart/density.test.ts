import { expect, test } from "vitest";
import { densityAt, densityCurve } from "./density";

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
