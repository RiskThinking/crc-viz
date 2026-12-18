import { chartAriaProps, describeChart } from "../shared/accessibility";
import {
  Chart as ChartJS,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  type ChartData,
  type ChartOptions,
  type Plugin,
} from "chart.js";
import { color as parseColor } from "d3-color";
import { useMemo, useRef } from "react";
import { Line } from "react-chartjs-2";
import {
  AXIS_BORDER_COLOUR,
  type ChartFontSizes,
  DEFAULT_CURVE_COLORS,
  DEFAULT_FONT_SIZES,
  type ChartTooltipStyle,
  type DistributionSeries,
  createChartTooltip,
  GRID_COLOUR,
  GRID_DASH,
  TICK_STYLE,
  distributionLegendLabel,
  distributionReferenceLines,
  finiteValues,
  legendGapPlugin,
  referenceLinesPlugin,
  textFont,
  titleStyle,
  withUnit,
} from "../shared";
import { type DensityPoint, densityAt, densityCurve } from "./density";

ChartJS.register(
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Filler,
  Legend,
);

export type DensityAreaChartProps = {
  /** Text alternative for screen readers. Default: a summary of the chart kind, axes and series names. */
  ariaLabel?: string;
  /** One density area per series, estimated from its raw `values`. */
  series: DistributionSeries[];
  /** Appended to percentile values in the legend and the baseline label, e.g. "m" or "days". */
  unit?: string;
  /** A black reference line, shown unless a percentile line sits at the same value. */
  baseline?: number;
  /** Title of the value (x) axis, e.g. "Rainfall (mm)". */
  xTitle?: string;
  /** Title of the density (y) axis. Default "Density (%)". */
  yTitle?: string;
  /** Text sizes in px. Defaults: tick 13, title 14, legend 14. */
  fontSizes?: ChartFontSizes;
  /** Where the legend sits, or "none" to hide it. Default "top". */
  legendPosition?: "top" | "bottom" | "left" | "right" | "none";
  /** Show the tooltip on hover. Default false, as on the Velo chart. */
  showTooltip?: boolean;
  /** Tooltip theme, as on the map tooltip. Default "dark". */
  uiStyle?: ChartTooltipStyle;
};

// The Velo fill: opaque at the top of the curve, fading to ~7% (hex "12") at
// the axis. Painted against the y scale so every area shares one gradient.
const FADE_OPACITY = 0x12 / 255;
const gradientFill =
  (colour: string) =>
  ({ chart }: { chart: ChartJS }) => {
    // Chart.js also resolves the fill before layout, when the scale has no pixels yet.
    const y = chart.scales.y;
    const top = y?.getPixelForValue(100);
    const bottom = y?.getPixelForValue(0);
    if (!chart.chartArea || !Number.isFinite(top) || !Number.isFinite(bottom)) return colour;
    const gradient = chart.ctx.createLinearGradient(0, top, 0, bottom);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(
      1,
      parseColor(colour)?.copy({ opacity: FADE_OPACITY }).formatRgb() ?? colour,
    );
    return gradient;
  };

const formatTick = (value: number) => COMPACT_X.format(value);
const COMPACT_X = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 3,
});

const SWATCH_WIDTH = 38;
const SWATCH_HEIGHT = 14;
const SWATCH_OUTLINE = 2;
const swatchCache = new Map<string, HTMLCanvasElement>();

/**
 * Legend swatch: an outlined box filled with the area's own gradient. Chart.js
 * legend boxes only take a flat colour, but it draws a canvas point style
 * centred exactly where it would draw the box, so the swatch stays aligned with
 * its label. (Painting over the box afterwards is not safe: the legend's hit
 * boxes are measured before web fonts load and drift away from what is drawn.)
 */
function legendSwatch(colour: string): HTMLCanvasElement {
  const dpr =
    typeof window !== "undefined" ? Math.max(1, Math.round(window.devicePixelRatio || 1)) : 1;
  const key = `${colour}|${dpr}`;
  const cached = swatchCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement("canvas");
  canvas.width = SWATCH_WIDTH * dpr;
  canvas.height = SWATCH_HEIGHT * dpr;
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.scale(dpr, dpr);
    const half = SWATCH_OUTLINE / 2;
    const gradient = ctx.createLinearGradient(0, 0, 0, SWATCH_HEIGHT);
    gradient.addColorStop(0, colour);
    gradient.addColorStop(
      1,
      parseColor(colour)?.copy({ opacity: FADE_OPACITY }).formatRgb() ?? colour,
    );
    ctx.fillStyle = gradient;
    ctx.fillRect(half, half, SWATCH_WIDTH - SWATCH_OUTLINE, SWATCH_HEIGHT - SWATCH_OUTLINE);
    ctx.lineWidth = SWATCH_OUTLINE;
    ctx.strokeStyle = colour;
    ctx.strokeRect(half, half, SWATCH_WIDTH - SWATCH_OUTLINE, SWATCH_HEIGHT - SWATCH_OUTLINE);
  }
  // Chart.js draws a canvas point style at the canvas's width and height
  // properties, so report the CSS size while the bitmap stays at device
  // resolution to keep the swatch sharp.
  Object.defineProperty(canvas, "width", { value: SWATCH_WIDTH });
  Object.defineProperty(canvas, "height", { value: SWATCH_HEIGHT });
  swatchCache.set(key, canvas);
  return canvas;
}

const PLUGINS = [referenceLinesPlugin, legendGapPlugin] as Plugin<"line">[];

/** Kernel density areas of one or more distributions, as in the Velo risk distribution chart. */
export function DensityAreaChart({
  series,
  unit,
  baseline,
  xTitle: xTitleProp,
  yTitle = "Density (%)",
  fontSizes,
  legendPosition = "top",
  uiStyle = "dark",
  showTooltip = false,
  ariaLabel,
}: DensityAreaChartProps) {
  // The value axis always carries the unit, unless the title already does.
  const xTitle = withUnit(xTitleProp, unit);
  // Density is a percentage, so its axis title always carries "%".
  const yAxisTitle = withUnit(yTitle, "%");
  const colourFor = (s: DistributionSeries, index: number) =>
    s.color ?? DEFAULT_CURVE_COLORS[index % DEFAULT_CURVE_COLORS.length];

  const data = useMemo<ChartData<"line", { x: number; y: number }[]>>(
    () => ({
      datasets: series.map((s, index) => {
        const colour = colourFor(s, index);
        const finite = finiteValues(s.values);
        const empty = finite.length === 0;
        return {
          label: distributionLegendLabel(s, unit, !empty),
          data: empty ? [] : densityCurve(finite),
          fill: "origin",
          backgroundColor: gradientFill(colour),
          borderColor: colour,
          borderWidth: 2,
          pointRadius: 0,
          pointHoverRadius: 0,
          tension: 0,
          hidden: empty,
          // Read by the legend, whose swatch cannot use the gradient.
          legendColour: colour,
        };
      }),
    }),
    // biome-ignore lint/correctness/useExhaustiveDependencies: colourFor only reads `series`
    [series, unit],
  );

  const tickSize = fontSizes?.tick ?? DEFAULT_FONT_SIZES.tick;
  const titleSize = fontSizes?.title ?? DEFAULT_FONT_SIZES.title;
  const legendSize = fontSizes?.legend ?? DEFAULT_FONT_SIZES.legend;

  // Last pointer position over the canvas, for placing the tooltip.
  const pointer = useRef({ x: 0, y: 0 });

  const options = useMemo<ChartOptions<"line">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: "index", axis: "x", intersect: false },
      // Runs before the tooltip updates, so `pointer` is current when it is placed.
      onHover: (event) => {
        pointer.current = { x: event.x ?? 0, y: event.y ?? 0 };
      },
      scales: {
        // Axes follow BarLineChart: solid category-style x axis without
        // gridlines, dashed horizontal gridlines on the value axis.
        x: {
          type: "linear",
          // Span the data exactly, with no rounding out to a tick.
          bounds: "data",
          title: {
            display: Boolean(xTitle),
            text: xTitle,
            ...titleStyle(titleSize),
          },
          ticks: {
            ...TICK_STYLE,
            font: textFont(tickSize, 300),
            padding: 8,
            includeBounds: false,
            callback: (value) => (typeof value === "number" ? formatTick(value) : value),
          },
          border: { color: AXIS_BORDER_COLOUR },
          // No tick marks, so no tick length is reserved between axis and labels.
          grid: { display: false, drawTicks: false },
        },
        y: {
          type: "linear",
          min: 0,
          max: 101,
          title: {
            display: Boolean(yAxisTitle),
            text: yAxisTitle,
            ...titleStyle(titleSize),
          },
          ticks: {
            ...TICK_STYLE,
            font: textFont(tickSize, 300),
            padding: 6,
            includeBounds: false,
            callback: (value) => (typeof value === "number" ? value.toFixed(0) : value),
          },
          border: { color: AXIS_BORDER_COLOUR, dash: GRID_DASH },
          grid: { color: GRID_COLOUR, drawTicks: false, tickBorderDash: GRID_DASH },
        },
      },
      plugins: {
        legendGap: 16,
        tooltip: {
          enabled: false,
          external: !showTooltip ? undefined : createChartTooltip<"line">({
            uiStyle,
            unit: "%",
            valueDecimals: 1,
            describe: (chart) => {
              // Hang off the cursor, so the tooltip follows it at a steady height.
              const { x: px, y: py } = pointer.current;
              const value = chart.scales.x?.getValueForPixel(px);
              if (value === undefined) return null;
              // Read every series at the hovered x. Chart.js's own hit list pairs
              // the n-th point of each series, but each series has its own x grid.
              const rows = chart.data.datasets.flatMap((dataset, i) => {
                if (!chart.isDatasetVisible(i)) return [];
                const density = densityAt(dataset.data as DensityPoint[], value);
                if (density === undefined) return [];
                return [
                  {
                    label: dataset.label ?? "",
                    value: density,
                    color: (dataset as { legendColour?: string }).legendColour ?? "#888",
                    swatch: "square" as const,
                  },
                ];
              });
              if (rows.length === 0) return null;
              return {
                title: `${xTitle ? `${xTitle}: ` : ""}${formatTick(value)}`,
                anchor: { x: px, y: py },
                rows,
              };
            },
          }),
        },
        referenceLines: {
          lines: distributionReferenceLines(series, (i) => colourFor(series[i], i), baseline, unit),
          fontSize: tickSize,
        },
        legend: {
          display: legendPosition !== "none",
          position: legendPosition === "none" ? "top" : legendPosition,
          // The Velo legend entries cannot be toggled.
          onClick: () => {},
          labels: {
            usePointStyle: true,
            pointStyle: "rect",
            boxWidth: 38,
            boxHeight: 14,
            pointStyleWidth: 38,
            color: "#000",
            font: textFont(legendSize, 400),
            generateLabels: (chart) =>
              ChartJS.defaults.plugins.legend.labels.generateLabels(chart).map((item) => {
                const dataset = chart.data.datasets[item.datasetIndex ?? 0] as {
                  legendColour?: string;
                };
                const colour = dataset?.legendColour ?? String(item.fillStyle);
                // A series without data is hidden; its swatch greys out.
                return { ...item, pointStyle: legendSwatch(item.hidden ? "#b5b6b8" : colour) };
              }),
          },
        },
      },
    }),
    // biome-ignore lint/correctness/useExhaustiveDependencies: colourFor only reads `series`
    [series, unit, baseline, xTitle, yAxisTitle, legendPosition, uiStyle, showTooltip, tickSize, titleSize, legendSize],
  );

  return (
    <div
      style={{ position: "relative", width: "100%", height: "100%" }}
      {...chartAriaProps(
        ariaLabel ?? describeChart({ kind: "Density chart", subject: xTitle, items: series.map((s) => s.label) }),
      )}
    >
      <Line data={data} options={options} plugins={PLUGINS} />
    </div>
  );
}
