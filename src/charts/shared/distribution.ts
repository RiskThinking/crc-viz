import type { ReferenceLine } from "./reference-lines";

/** One distribution (e.g. a group or a period) of raw values, as plotted by the density and histogram charts. */
export type DistributionSeries = {
  id: string;
  label: string;
  /** Raw sample values. Missing ones (null, undefined, NaN) are ignored; a series with none left shows as "No data". */
  values: (number | null | undefined)[];
  /** Marked with a vertical line, and shown in the legend entry. */
  percentile?: number;
  color?: string;
};

/** The finite numbers of `values`; null, undefined, NaN and Infinity are dropped, never read as zero. */
export function finiteValues(values: readonly (number | null | undefined)[] | undefined): number[] {
  return values ? values.filter((v): v is number => typeof v === "number" && Number.isFinite(v)) : [];
}

// Same opacity ladder as the Velo charts: each later series is more see-through.
export const seriesOpacity = (index: number) => Math.max(0.9 - index * 0.2, 0.1);

/** Legend text: "Label: 12 unit", or "Label: No data" without values. */
export function distributionLegendLabel(
  series: DistributionSeries,
  unit?: string,
  hasData?: boolean,
): string {
  const empty = hasData === undefined ? !finiteValues(series.values).length : !hasData;
  if (empty) return `${series.label}: No data`;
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
