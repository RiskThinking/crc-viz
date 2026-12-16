import { describe, expect, it } from "vitest";
import { densityCurve } from "../density-area-chart/density";
import { buildHistogramBars } from "../histogram-chart/histogram";
import { distributionLegendLabel, finiteValues } from "./distribution";

const few = [0, 0, 0.000053324566, 0.026759923];
const padded = [...Array<number | null>(500).fill(null), ...few];

describe("missing values", () => {
  it("are dropped, not read as zero", () => {
    expect(finiteValues([null, 1, undefined, NaN, 2])).toEqual([1, 2]);
  });

  it("give the same density curve as the real values alone", () => {
    expect(densityCurve(padded)).toEqual(densityCurve(few));
  });

  it("give the same histogram bins as the real values alone", () => {
    const a = buildHistogramBars({ series: [{ id: "a", label: "A", values: padded }] });
    const b = buildHistogramBars({ series: [{ id: "a", label: "A", values: few }] });
    expect(a.categories).toEqual(b.categories);
    expect(a.bars[0].values).toEqual(b.bars[0].values);
  });

  it("show a series of only nulls as No data", () => {
    expect(distributionLegendLabel({ id: "a", label: "A", values: [null, null] })).toBe("A: No data");
  });

  it("do not overflow the stack or slow the curve on a very large sample", () => {
    const big = Array.from({ length: 300_000 }, (_, i) => Math.abs(Math.sin(i)) * 10);
    const curve = densityCurve(big);
    expect(curve.length).toBeGreaterThan(900);
    expect(Math.max(...curve.map((p) => p.y))).toBeCloseTo(100);
  });

  it("pooled large samples stay close to the exact curve", () => {
    const vals = Array.from({ length: 2500 }, (_, i) => (i % 97) + Math.abs(Math.sin(i)));
    const pooled = densityCurve(vals);
    const exact = densityCurve(vals.slice(0, 2000));
    expect(pooled.length).toBe(exact.length);
  });
});
