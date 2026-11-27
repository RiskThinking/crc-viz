import type { Chart } from "chart.js";
import {
  createChartTooltip,
  type ChartTooltipStyle,
  type TooltipPlacer,
} from "../shared";

export type CurveTooltipStyle = ChartTooltipStyle;

const OFFSET = 12;

export type CurveTooltipOptions = {
  uiStyle: CurveTooltipStyle;
  /** Header text for the hovered x value. */
  title: (x: number) => string;
  unit?: string;
  /** Round values down to this many decimals (0 = whole number). */
  valueDecimals?: number;
};

/** Pixel samples along every visible curve, for overlap tests. */
function curveSamples(chart: Chart): { x: number; y: number }[] {
  const samples: { x: number; y: number }[] = [];
  chart.data.datasets.forEach((_, datasetIndex) => {
    if (!chart.isDatasetVisible(datasetIndex)) return;
    const points = chart.getDatasetMeta(datasetIndex).data;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      for (let step = 0; step <= 8; step++) {
        const t = step / 8;
        samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
  });
  return samples;
}

/**
 * Try above, right, below and left of the hovered point, and keep the spot
 * that covers the fewest curve samples (and never the point itself). Each
 * candidate is clamped inside the chart. Ties keep that order.
 */
const placeAwayFromCurves: TooltipPlacer = (
  chart,
  { x: px, y: py },
  { width, height },
) => {
  const clampX = (x: number) => Math.max(0, Math.min(x, chart.width - width));
  const clampY = (y: number) => Math.max(0, Math.min(y, chart.height - height));
  const candidates = [
    { left: clampX(px - width / 2), top: clampY(py - height - OFFSET) },
    { left: clampX(px + OFFSET), top: clampY(py - height / 2) },
    { left: clampX(px - width / 2), top: clampY(py + OFFSET) },
    { left: clampX(px - width - OFFSET), top: clampY(py - height / 2) },
  ];
  const samples = curveSamples(chart);
  const covers = (c: { left: number; top: number }, x: number, y: number) =>
    x >= c.left - 4 && x <= c.left + width + 4 && y >= c.top - 4 && y <= c.top + height + 4;
  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    let score = covers(candidate, px, py) ? 1000 : 0;
    for (const sample of samples) if (covers(candidate, sample.x, sample.y)) score++;
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
};

/** Chart.js `external` tooltip handler for CurveChart. */
export function createCurveTooltip({
  uiStyle,
  title,
  unit,
  valueDecimals,
}: CurveTooltipOptions) {
  return createChartTooltip<"scatter">({
    uiStyle,
    unit,
    valueDecimals,
    place: placeAwayFromCurves,
    describe: (_, tooltip) => {
      const points = tooltip.dataPoints;
      if (points.length === 0) return null;
      return {
        title: title((points[0].raw as { x: number }).x),
        anchor: { x: tooltip.caretX, y: tooltip.caretY },
        rows: points.map((item) => {
          const dashed = Array.isArray(item.dataset.borderDash)
            ? item.dataset.borderDash.length > 0
            : false;
          return {
            label: item.dataset.label ?? "",
            value: (item.raw as { y: number }).y,
            color: String(item.dataset.borderColor ?? "#888"),
            swatch: dashed ? ("dashed-square" as const) : ("square" as const),
          };
        }),
      };
    },
  });
}
