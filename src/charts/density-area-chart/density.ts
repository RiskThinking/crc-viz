// Kernel density estimate, as in the Velo risk distribution chart.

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

const gaussianKernel = (u: number) => Math.exp(-0.5 * u * u) / Math.sqrt(2 * Math.PI);

/**
 * Silverman's rule-of-thumb bandwidth. Heavily tied samples (e.g. mostly zeros)
 * have an interquartile range of 0, which would give a bandwidth of 0 and no
 * curve at all, so the standard deviation is used then, as R's bw.nrd0 does.
 * NaN when there is no spread to estimate from (fewer than two distinct values).
 */
export function silvermanBandwidth(values: number[]): number {
  const sorted = [...values].sort((a, b) => a - b);
  const sd = deviation(values);
  const iqr = quantile(sorted, 0.75) - quantile(sorted, 0.25);
  let spread = Math.min(sd, iqr / 1.34);
  if (!(spread > 0)) spread = sd;
  return 1.06 * spread * values.length ** (-1 / 5);
}

export type DensityPoint = { x: number; y: number };

/**
 * Gaussian KDE sampled at 1000 points from the minimum to the maximum value,
 * scaled so the peak is 100 and cut off below zero (the curve is for
 * non-negative measures). Non-finite values are ignored. Empty when there is
 * nothing to estimate.
 */
export function densityCurve(rawValues: number[], samples = 1000): DensityPoint[] {
  // One NaN or Infinity would make the range non-finite and drop the whole curve.
  const values = rawValues.filter(Number.isFinite);
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  const bandwidth = silvermanBandwidth(values);
  if (!(max > min) || !(bandwidth > 0)) return [];

  const step = (max - min) / samples;
  const points: DensityPoint[] = [];
  for (let i = 0; i < samples; i++) {
    const x = min + i * step;
    if (x < 0) continue;
    let sum = 0;
    for (const v of values) sum += gaussianKernel((x - v) / bandwidth);
    points.push({ x, y: sum / values.length / bandwidth });
  }
  const peak = Math.max(...points.map((p) => p.y));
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
