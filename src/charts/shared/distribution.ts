import type { ReferenceLine } from "./reference-lines";

/** One distribution (e.g. a group or a period) of raw values, as plotted by the density and histogram charts. */
export type DistributionSeries = {
  id: string;
  label: string;
  /** Raw sample values. An empty array shows the series as "No data". */
  values: number[];
  /** Marked with a vertical line, and shown in the legend entry. */
  percentile?: number;
  color?: string;
};

// Same opacity ladder as the Velo charts: each later series is more see-through.
const BASE_OPACITY = 0.9;
const OPACITY_STEP = 0.2;
const MIN_OPACITY = 0.1;
export const seriesOpacity = (index: number) =>
  Math.max(BASE_OPACITY - index * OPACITY_STEP, MIN_OPACITY);

/** Legend text: "Label: 12 unit", or "Label: No data" without values. */
export function distributionLegendLabel(series: DistributionSeries, unit?: string): string {
  if (!series.values.length) return `${series.label}: No data`;
  if (series.percentile === undefined) return series.label;
  return `${series.label}: ${series.percentile}${unit ? ` ${unit}` : ""}`;
}

/**
 * One line per distinct percentile (series sharing a value share a line,
 * coloured by the first), plus a black labelled baseline when it does not
 * coincide with one of them.
 */
export function distributionReferenceLines(
  series: DistributionSeries[],
  fallbackColor: (index: number) => string,
  baseline?: number,
  unit?: string,
): ReferenceLine[] {
  const lines = new Map<number, ReferenceLine>();
  series.forEach((s, index) => {
    const value = s.percentile;
    if (value === undefined || !Number.isFinite(value) || lines.has(value)) return;
    lines.set(value, { value, color: s.color ?? fallbackColor(index) });
  });
  // Zero is a valid baseline, so test for undefined rather than truthiness.
  if (baseline !== undefined && Number.isFinite(baseline) && !lines.has(baseline)) {
    lines.set(baseline, {
      value: baseline,
      color: "#000",
      label: `Baseline: ${baseline}${unit ? ` ${unit}` : ""}`,
    });
  }
  return [...lines.values()];
}
