// Kernel density estimate, as in the Velo risk distribution chart.
import { finiteValues } from "../shared/distribution";

// Above this many values the sum over every value for every sample point gets slow, so the values are first
// pooled into fine bins (far narrower than the bandwidth) and each bin counts as its centre, weighted.
const EXACT_LIMIT = 2000;
const POOL_BINS = 4000;

const INV_SQRT_2PI = 1 / Math.sqrt(2 * Math.PI);
// Beyond 6 standard deviations, exp(-0.5 * u^2) < 1.6e-8 (invisible on a 0–100 curve).
const KERNEL_CUTOFF_SIGMA = 6;

const mean = (values: number[]) => values.reduce((a, b) => a + b, 0) / values.length;

// Sample standard deviation (n - 1), like d3.deviation.
const deviation = (values: number[]) => {
  if (values.length < 2) return NaN;
  const m = mean(values);
  return Math.sqrt(values.reduce((a, v) => a + (v - m) ** 2, 0) / (values.length - 1));
};

// Linear-interpolated quantile of sorted values, like d3.quantile.
const quantile = (sorted: number[], p: number) => {
  const i = (sorted.length - 1) * p;
  const lower = Math.floor(i);
  const upper = Math.min(lower + 1, sorted.length - 1);
  return sorted[lower] + (sorted[upper] - sorted[lower]) * (i - lower);
};

function bandwidthFromSorted(sorted: number[]): number {
  const sd = deviation(sorted);
  const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
  let spread = Math.min(sd, iqr / 1.34);
  if (!(spread > 0)) spread = sd;
  return 1.06 * spread * sorted.length ** (-1 / 5);
}

/**
 * Silverman's rule-of-thumb bandwidth. Heavily tied samples (e.g. mostly zeros)
 * have an interquartile range of 0, which would give a bandwidth of 0 and no
 * curve at all, so the standard deviation is used then, as R's bw.nrd0 does.
 * NaN when there is no spread to estimate from (fewer than two distinct values).
 */
export function silvermanBandwidth(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  return bandwidthFromSorted(sorted);
}

export type DensityPoint = { x: number; y: number };

/**
 * Gaussian KDE sampled at 1000 points from the minimum to the maximum value,
 * scaled so the peak is 100 and cut off below zero (the curve is for
 * non-negative measures). Non-finite values are ignored. Empty when there is
 * nothing to estimate.
 */
export function densityCurve(rawValues: readonly (number | null | undefined)[], samples = 1000): DensityPoint[] {
  // One NaN or Infinity would make the range non-finite and drop the whole curve.
  const values = finiteValues(rawValues);
  if (values.length < 2) return [];
  const sorted = [...values].sort((a, b) => a - b);
  const min = sorted[0];
  const max = sorted[sorted.length - 1];
  const bandwidth = bandwidthFromSorted(sorted);
  if (!(max > min) || !(bandwidth > 0)) return [];

  // Sorted [centre, weight] pairs the kernel is summed over.
  let centres = sorted;
  let weights: number[] | null = null;
  if (sorted.length > EXACT_LIMIT) {
    const binWidth = (max - min) / POOL_BINS;
    const counts = new Array<number>(POOL_BINS).fill(0);
    for (const v of sorted) counts[Math.min(POOL_BINS - 1, Math.floor((v - min) / binWidth))]++;
    centres = [];
    weights = [];
    for (let i = 0; i < POOL_BINS; i++) {
      const c = counts[i];
      if (c) {
        centres.push(min + (i + 0.5) * binWidth);
        weights.push(c);
      }
    }
  }

  const step = (max - min) / samples;
  const invBandwidth = 1 / bandwidth;
  const cutoff = KERNEL_CUTOFF_SIGMA * bandwidth;
  const scale = INV_SQRT_2PI / sorted.length / bandwidth;
  const points: DensityPoint[] = [];
  let peak = 0;
  let lo = 0;
  let hi = 0;
  for (let i = 0; i < samples; i++) {
    const x = min + i * step;
    if (x < 0) continue;
    const minC = x - cutoff;
    const maxC = x + cutoff;
    while (lo < centres.length && centres[lo] < minC) lo++;
    while (hi < centres.length && centres[hi] <= maxC) hi++;
    let sum = 0;
    for (let j = lo; j < hi; j++) {
      const u = (x - centres[j]) * invBandwidth;
      sum += (weights ? weights[j] : 1) * Math.exp(-0.5 * u * u);
    }
    const y = sum * scale;
    if (y > peak) peak = y;
    points.push({ x, y });
  }
  if (points.length === 0 || !(peak > 0)) return [];
  return points.map((p) => ({ x: p.x, y: (p.y / peak) * 100 }));
}

/**
 * Density at `x`, linearly interpolated between the two surrounding samples of
 * a curve sorted by x. Undefined outside the curve's range.
 */
export function densityAt(curve: DensityPoint[], x: number): number | undefined {
  if (curve.length === 0 || x < curve[0].x || x > curve[curve.length - 1].x) return undefined;
  let lo = 0;
  let hi = curve.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (curve[mid].x <= x) lo = mid;
    else hi = mid;
  }
  const a = curve[lo];
  const b = curve[hi];
  return b.x === a.x ? a.y : a.y + ((b.y - a.y) * (x - a.x)) / (b.x - a.x);
}
