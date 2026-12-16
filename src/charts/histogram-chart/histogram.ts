import type { BarLineChartProps } from "../bar-line-chart";
import {
  DEFAULT_CURVE_COLORS,
  type DistributionSeries,
  distributionLegendLabel,
  finiteValues,
  distributionReferenceLines,
  seriesOpacity,
} from "../shared";

export type HistogramOptions = {
  series: DistributionSeries[];
  /** Appended to percentile values in the legend and the baseline label. */
  unit?: string;
  /** A black reference line, shown unless a percentile line sits at the same value. */
  baseline?: number;
  /**
   * Values that set the bin width, as in the Velo chart, where one reference series sets the width for all:
   * the width is (max - min) / sqrt(count) of these. Default: the first series
   * with values.
   */
  baseValues?: number[];
  /** Plot each bin as a share of its series' values (%) instead of a count. */
  percent?: boolean;
  /** Overrides the computed bin width. */
  binWidth?: number;
  /** Formats the bin labels on the category axis. */
  formatBin?: (centre: number) => string;
};

/** Bin width by the square-root rule: (max - min) / sqrt(n), like the Velo chart. */
export function squareRootBinWidth(values: readonly (number | null | undefined)[] | undefined): number | null {
  const finite = finiteValues(values);
  if (!finite.length) return null;
  let min = Infinity;
  let max = -Infinity;
  for (const v of finite) {
    if (v < min) min = v;
    if (v > max) max = v;
  }
  const width = (max - min) / Math.sqrt(finite.length);
  return width > 0 ? width : null;
}

// Enough decimals to tell neighbouring bin centres apart.
function binLabelFormatter(binWidth: number) {
  const digits = Math.min(6, Math.max(0, Math.ceil(-Math.log10(binWidth)) + 1));
  const format = new Intl.NumberFormat(undefined, { maximumFractionDigits: digits });
  return (centre: number) => format.format(centre);
}

export type HistogramBars = Pick<
  BarLineChartProps,
  "categories" | "bars" | "referenceLines" | "overlap" | "barWidth" | "barPercentage" | "edgePadding" | "baselineGap" | "valueTickSuffix" | "maxCategoryTicks"
>;

/**
 * Turns raw distributions into the categories, bars and reference lines
 * BarLineChart needs to look like the Velo histogram: bins of one shared
 * width, series overlaid with falling opacity, and a vertical line at each
 * percentile.
 *
 * Bins sit on one grid starting at the lowest value of any series, so
 * overlaid bars line up exactly; Velo starts each series' bins at its own
 * minimum. Values fall in [edge, next edge), and the maximum joins the last bin.
 */
export function buildHistogramBars({
  series,
  unit,
  baseline,
  baseValues,
  percent = false,
  binWidth,
  formatBin,
}: HistogramOptions): HistogramBars {
  const colourFor = (s: DistributionSeries, index: number) =>
    s.color ?? DEFAULT_CURVE_COLORS[index % DEFAULT_CURVE_COLORS.length];
  const common = {
    overlap: true,
    // Bars fill their bins and touch; the white bar edge makes the gap.
    barWidth: 1,
    barPercentage: 1,
    // A small gap to the axes, as in the bar-line histogram.
    edgePadding: 0.25,
    baselineGap: 3,
    valueTickSuffix: percent ? "%" : "",
    maxCategoryTicks: 12,
  };

  const cleaned = series.map((s) => finiteValues(s.values));

  let min = Infinity;
  let max = -Infinity;
  let totalFinite = 0;
  for (const values of cleaned) {
    totalFinite += values.length;
    for (const v of values) {
      if (v < min) min = v;
      if (v > max) max = v;
    }
  }
  if (totalFinite === 0) {
    // Nothing to bin; the legend still lists every series as "No data".
    return {
      ...common,
      categories: [],
      bars: series.map((s, i) => ({
        id: s.id,
        label: distributionLegendLabel(s, unit, cleaned[i].length > 0),
        color: colourFor(s, i),
        values: [],
      })),
    };
  }

  // The reference series sets the width. If it has no spread (a constant
  // sample), use all values together; if no value differs from another, draw
  // one bin centred on that value.
  const reference = baseValues ?? cleaned.find((v) => v.length);
  const allWidth = max > min ? (max - min) / Math.sqrt(totalFinite) : null;
  const width: number =
    (binWidth && binWidth > 0 ? binWidth : undefined) ??
    squareRootBinWidth(reference) ??
    allWidth ??
    1;
  if (!(max > min)) min -= width / 2;
  const binCount = Math.max(1, Math.ceil((max - min) / width - 1e-9));
  const label = formatBin ?? binLabelFormatter(width);
  const categories = Array.from({ length: binCount }, (_, i) => label(min + (i + 0.5) * width));

  const bars = series.map((s, index) => {
    const counts = new Array<number>(binCount).fill(0);
    const finite = cleaned[index];
    for (const v of finite) {
      const bin = Math.min(binCount - 1, Math.max(0, Math.floor((v - min) / width)));
      counts[bin]++;
    }
    const total = finite.length;
    return {
      id: s.id,
      label: distributionLegendLabel(s, unit, total > 0),
      color: colourFor(s, index),
      opacity: seriesOpacity(index),
      // A thin white edge, as on the Velo bars, keeps overlapping series apart.
      borderColor: "#fff",
      borderWidth: 1,
      values: percent && total ? counts.map((c) => (c / total) * 100) : counts,
    };
  });

  // Category i is centred on index i, so a value sits at (v - min) / width - 0.5.
  const referenceLines = distributionReferenceLines(series, (i) => colourFor(series[i], i), baseline, unit).map(
    (line) => ({ ...line, value: (line.value - min) / width - 0.5 }),
  );

  return { ...common, categories, bars, referenceLines };
}
