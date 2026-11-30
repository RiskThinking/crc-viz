import { expect, test } from "vitest";
import { distributionReferenceLines, type DistributionSeries } from "./distribution";

const series: DistributionSeries[] = [
  { id: "a", label: "A", values: [1, 2, 3], percentile: 2, color: "#111" },
  { id: "b", label: "B", values: [1, 2, 3], percentile: 2, color: "#222" },
  { id: "c", label: "C", values: [1, 2, 3], percentile: 5, color: "#333" },
];
const fallback = () => "#999";

test("series sharing a percentile share one line, in the first series' colour", () => {
  const lines = distributionReferenceLines(series, fallback);
  expect(lines.map((l) => [l.value, l.color])).toEqual([
    [2, "#111"],
    [5, "#333"],
  ]);
});

test("a baseline of zero is drawn", () => {
  const lines = distributionReferenceLines(series, fallback, 0, "m");
  const baseline = lines.find((l) => l.label);
  expect(baseline).toMatchObject({ value: 0, color: "#000", label: "Baseline: 0 m" });
});

test("a baseline matching a percentile adds no extra line, and none is drawn when missing", () => {
  expect(distributionReferenceLines(series, fallback, 2)).toHaveLength(2);
  expect(distributionReferenceLines(series, fallback)).toHaveLength(2);
  expect(distributionReferenceLines(series, fallback, Number.NaN)).toHaveLength(2);
});
