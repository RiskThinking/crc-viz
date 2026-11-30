import type { ChartType, Plugin } from "chart.js";
import { FONT_FAMILY } from "./chart-style";

export type ReferenceLine = {
  /** Position along the category/x axis, in that scale's own units. */
  value: number;
  color: string;
  /** Text drawn beside the top of the line. */
  label?: string;
  /** Line width in px. Default 2. */
  width?: number;
};

export type ReferenceLinesOptions = {
  lines?: ReferenceLine[];
  /** Which physical axis the lines are positioned on. Default "x". */
  axis?: "x" | "y";
  fontSize?: number;
};

declare module "chart.js" {
  interface PluginOptionsByType<TType extends ChartType> {
    referenceLines?: ReferenceLinesOptions;
  }
}

/**
 * Draws lines across the plot area at fixed positions, above the datasets
 * (like Highcharts plot lines, e.g. a percentile or a baseline). Lines are
 * read from `options.plugins.referenceLines`.
 */
export const referenceLinesPlugin: Plugin = {
  id: "referenceLines",
  afterDatasetsDraw(chart, _args, options: ReferenceLinesOptions) {
    const lines = options?.lines;
    if (!lines?.length) return;
    const vertical = (options.axis ?? "x") === "x";
    const scale = chart.scales[vertical ? "x" : "y"];
    if (!scale) return;
    const { ctx, chartArea } = chart;
    ctx.save();
    ctx.beginPath();
    ctx.rect(chartArea.left, chartArea.top, chartArea.width, chartArea.height);
    ctx.clip();
    ctx.setLineDash([]);
    ctx.font = `400 ${options.fontSize ?? 13}px ${FONT_FAMILY}`;
    ctx.textBaseline = "alphabetic";
    for (const line of lines) {
      if (!Number.isFinite(line.value)) continue;
      const px = scale.getPixelForValue(line.value);
      ctx.beginPath();
      if (vertical) {
        ctx.moveTo(px, chartArea.top);
        ctx.lineTo(px, chartArea.bottom);
      } else {
        ctx.moveTo(chartArea.left, px);
        ctx.lineTo(chartArea.right, px);
      }
      ctx.strokeStyle = line.color;
      ctx.lineWidth = line.width ?? 2;
      ctx.stroke();
      if (line.label) {
        ctx.save();
        // Like Highcharts plot lines: vertical lines carry their label rotated
        // to run down along the line, just right of it, from the top.
        if (vertical) {
          ctx.translate(px + 4, chartArea.top + 6);
          ctx.rotate(Math.PI / 2);
          ctx.textAlign = "left";
          ctx.textBaseline = "bottom";
        } else {
          ctx.translate(chartArea.left + 6, px - 5);
          ctx.textAlign = "left";
          ctx.textBaseline = "alphabetic";
        }
        // A white halo keeps the label legible over the fills.
        ctx.lineJoin = "round";
        ctx.lineWidth = 3;
        ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
        ctx.strokeText(line.label, 0, 0);
        ctx.fillStyle = line.color;
        ctx.fillText(line.label, 0, 0);
        ctx.restore();
      }
    }
    ctx.restore();
  },
};
