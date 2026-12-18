import { expect, test } from "vitest";
import { buildHistogramBars, squareRootBinWidth } from "./histogram";

const spread = Array.from({ length: 100 }, (_, i) => i); // 0..99

const counts = (bars: ReturnType<typeof buildHistogramBars>, i: number) =>
  bars.bars[i].values as number[];

test("squareRootBinWidth is (max - min) / sqrt(n), and null without spread", () => {
  expect(squareRootBinWidth(spread)).toBeCloseTo(9.9);
  expect(squareRootBinWidth([3, 3, 3])).toBeNull();
  expect(squareRootBinWidth([])).toBeNull();
  expect(squareRootBinWidth(undefined)).toBeNull();
});

test("bins every series on one grid, and counts sum to the sample size", () => {
  const result = buildHistogramBars({
    series: [
      { id: "a", label: "A", values: spread },
      { id: "b", label: "B", values: spread.slice(0, 50) },
    ],
  });
  expect(counts(result, 0).reduce((a, b) => a + b, 0)).toBe(100);
  expect(counts(result, 1).reduce((a, b) => a + b, 0)).toBe(50);
  expect(counts(result, 0)).toHaveLength(result.categories.length);
});

test("a constant reference series does not blank the other series", () => {
  const result = buildHistogramBars({
    series: [
      { id: "flat", label: "Flat", values: [0, 0, 0, 0] },
      { id: "wide", label: "Wide", values: spread },
    ],
  });
  expect(result.categories.length).toBeGreaterThan(1);
  expect(counts(result, 0).reduce((a, b) => a + b, 0)).toBe(4);
  expect(counts(result, 1).reduce((a, b) => a + b, 0)).toBe(100);
});

test("when every value is identical there is one bin holding them all", () => {
  const result = buildHistogramBars({
    series: [{ id: "flat", label: "Flat", values: [7, 7, 7] }],
    formatBin: (centre) => String(centre),
  });
  expect(result.categories).toEqual(["7"]);
  expect(counts(result, 0)).toEqual([3]);
});

test("percent mode gives each series' bins a total of 100", () => {
  const result = buildHistogramBars({
    series: [{ id: "a", label: "A", values: spread }],
    percent: true,
  });
  expect(counts(result, 0).reduce((a, b) => a + b, 0)).toBeCloseTo(100);
});

test("no values anywhere gives no bins but keeps the legend entries", () => {
  const result = buildHistogramBars({ series: [{ id: "a", label: "A", values: [] }] });
  expect(result.categories).toEqual([]);
  expect(result.bars[0].label).toBe("A: No data");
});

test("a non-positive binWidth is ignored", () => {
  const result = buildHistogramBars({
    series: [{ id: "a", label: "A", values: spread }],
    binWidth: 0,
  });
  expect(result.categories.length).toBeGreaterThan(1);
});

test("squareRootBinWidth ignores null, undefined and NaN values", () => {
  expect(squareRootBinWidth([null, ...spread, undefined, Number.NaN])).toBeCloseTo(
    squareRootBinWidth(spread)!,
  );
});
