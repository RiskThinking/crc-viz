import {
  Chart as ChartJS,
  Legend,
  LinearScale,
  LineElement,
  LogarithmicScale,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
  type Plugin,
} from "chart.js";
import { scaleLinear } from "d3-scale";
import { useEffect, useMemo, useRef } from "react";
import { Scatter } from "react-chartjs-2";
import { COLOUR_SCHEMES } from "../shared";
import { createCurveTooltip, type CurveTooltipStyle } from "./curve-tooltip";

ChartJS.register(
  LinearScale,
  LogarithmicScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
);

export type CurvePoint = { x: number; y: number };

export type CurveSeries = {
  id: string;
  label: string;
  color?: string;
  /** x is plotted on the x axis, y on the y axis. */
  points: CurvePoint[];
  /** Draw the line dashed, e.g. a baseline next to a future scenario. */
  dashed?: boolean;
};

export type CurveMarker = { x: number; label: string };

export type CurveFontSizes = {
  /** Axis tick labels. Default 13. */
  tick?: number;
  /** Axis titles. Default 14. */
  title?: number;
  /** Legend entries. Default 14. */
  legend?: number;
};

export type CurveChartProps = {
  series: CurveSeries[];
  /** X axis scale. Default "linear". */
  xScale?: "log" | "linear";
  /** Tooltip heading for a given x value. Default: the x value itself. */
  formatX?: (x: number) => string;
  xTitle?: string;
  yTitle?: string;
  /** Shown after the value in the tooltip, e.g. "m" or "days / year". */
  unit?: string;
  /** Round tooltip values down to this many decimals (0 = whole number). */
  valueDecimals?: number;
  /** Vertical reference lines, e.g. the 100-year return period. */
  markers?: CurveMarker[];
  /** Text sizes in px. Defaults: tick 13, title 14, legend 14. */
  fontSizes?: CurveFontSizes;
  /** Where the legend sits, or "none" to hide it. Default "top", as on the Velo charts. */
  legendPosition?: "top" | "bottom" | "left" | "right" | "none";
  /** Tooltip theme, as on the map tooltip. Default "dark". */
  uiStyle?: CurveTooltipStyle;
  /**
   * "point" shows only the hovered dot; "x" shows every series' value at the
   * hovered x. Default "point".
   */
  tooltipMode?: "point" | "x";
  /**
   * Colours for series that set no `color`: a scheme id from the map's colour
   * schemes (e.g. "softBlue") or an explicit list of colours. Series are
   * spread along the ramp in order, so use it for ordered or related series.
   * Without it, up to three series use the "softBlue" ramp and four or more
   * take the default categorical palette.
   */
  colorScheme?: string | readonly string[];
};

export const DEFAULT_CURVE_COLORS = [
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#4b5563",
  "#65a30d",
] as const;

/** One colour per series, sampled along a ramp; undefined when the scheme is unknown. */
function rampColours(
  colorScheme: string | readonly string[] | undefined,
  count: number,
): string[] | undefined {
  if (!colorScheme || count === 0) return undefined;
  let colours: readonly string[] | undefined;
  if (typeof colorScheme === "string") {
    // Built-in ramps start very pale, which vanishes as a line on white.
    colours = COLOUR_SCHEMES.find((scheme) => scheme.id === colorScheme)?.colors.slice(1);
  } else {
    colours = colorScheme;
  }
  if (!colours?.length) return undefined;
  if (colours.length === 1) return Array(count).fill(colours[0]);
  const ramp = scaleLinear<string>()
    .domain(colours.map((_, i) => i / (colours.length - 1)))
    .range([...colours]);
  return Array.from({ length: count }, (_, i) =>
    ramp(count === 1 ? 1 : i / (count - 1)),
  );
}

const RAMP_COLOR_SCHEME = "softBlue";
// Up to this many series (e.g. three horizons) are shades of one colour.
const MAX_RAMP_SERIES = 3;

// Axis text follows the Velo charts (visual-eyes bar-line.tsx), a little
// smaller (Velo: 12.5 / 15 ticks, 16 titles) because these charts are shorter.
const FONT_FAMILY = '"Noto Sans", sans-serif';
const DEFAULT_FONT_SIZES = { tick: 13, title: 14, legend: 14 } as const;
const TICK_STYLE = { color: "#000" } as const;
const textFont = (size: number, weight: number) => ({
  family: FONT_FAMILY,
  size,
  style: "normal" as const,
  weight,
});
const titleStyle = (size: number) => ({
  color: "#000",
  font: textFont(size, 400),
});

// Large y values shorten to 10M, 4K and so on; small ones stay as they are.
const COMPACT_NUMBER = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

const AXIS_BORDER_COLOUR = "#595a5a";
const GRID_DASH = [4, 5];
const GRID_COLOUR = "rgba(89, 90, 90, 0.25)";

const NO_DATA_SUFFIX = ": No data";

// react-chartjs-2 only hands `plugins` to the Chart.js constructor, so the
// plugin is created once and reads the latest markers and font size from a ref.
function markersPlugin(
  ref: { current: { markers: CurveMarker[]; fontSize: number } },
): Plugin<"scatter"> {
  return {
    id: "curveMarkers",
    afterDatasetsDraw(chart) {
      const { ctx, chartArea, scales } = chart;
      const xScale = scales.x;
      const { markers, fontSize } = ref.current;
      if (!xScale || !markers.length) return;
      ctx.save();
      ctx.strokeStyle = "#6b7280";
      ctx.fillStyle = "#374151";
      ctx.lineWidth = 1;
      ctx.setLineDash([4, 4]);
      ctx.font = `400 ${fontSize}px ${FONT_FAMILY}`;
      for (const marker of markers) {
        const px = xScale.getPixelForValue(marker.x);
        if (px < chartArea.left || px > chartArea.right) continue;
        ctx.beginPath();
        ctx.moveTo(px, chartArea.top);
        ctx.lineTo(px, chartArea.bottom);
        ctx.stroke();
        ctx.fillText(marker.label, px + 4, chartArea.top + 12);
      }
      ctx.restore();
    },
  };
}

export function CurveChart({
  series,
  xScale = "linear",
  formatX,
  xTitle,
  yTitle,
  unit,
  valueDecimals,
  markers,
  uiStyle = "dark",
  tooltipMode = "point",
  fontSizes,
  legendPosition = "top",
  colorScheme,
}: CurveChartProps) {
  const scaleType = xScale;

  const data = useMemo<ChartData<"scatter">>(() => {
    // Up to three series (a baseline and a scenario, or a few horizons) read
    // as one family, so they default to shades of one colour; more fall back
    // to the categorical palette.
    const ramp = rampColours(
      colorScheme ?? (series.length <= MAX_RAMP_SERIES ? RAMP_COLOR_SCHEME : undefined),
      series.length,
    );
    return {
      datasets: series.map((s, index) => {
        const color =
          s.color ??
          ramp?.[index] ??
          DEFAULT_CURVE_COLORS[index % DEFAULT_CURVE_COLORS.length];
        const empty = s.points.length === 0;
        return {
          label: empty ? `${s.label}${NO_DATA_SUFFIX}` : s.label,
          data: s.points,
          showLine: true,
          borderColor: color,
          backgroundColor: color,
          borderDash: s.dashed ? [6, 4] : [],
          borderWidth: 2,
          pointRadius: 3,
          pointHoverRadius: 5,
          tension: 0,
          hidden: empty,
        };
      }),
    };
  }, [series, colorScheme]);

  const tickSize = fontSizes?.tick ?? DEFAULT_FONT_SIZES.tick;
  const titleSize = fontSizes?.title ?? DEFAULT_FONT_SIZES.title;
  const legendSize = fontSizes?.legend ?? DEFAULT_FONT_SIZES.legend;
  const sizes = useMemo(
    () => ({ tick: tickSize, title: titleSize, legend: legendSize }),
    [tickSize, titleSize, legendSize],
  );

  const options = useMemo<ChartOptions<"scatter">>(
    () => ({
      responsive: true,
      maintainAspectRatio: false,
      interaction:
        tooltipMode === "x"
          ? { mode: "x", intersect: false }
          : { mode: "nearest", intersect: true },
      scales: {
        // Grid follows the Velo charts (dashed grey lines, dark axis border),
        // with vertical lines kept too, which suit a return-period axis.
        x: {
          type: scaleType === "log" ? "logarithmic" : "linear",
          title: {
            display: Boolean(xTitle),
            text: xTitle,
            ...titleStyle(sizes.title),
            padding: { top: 4 },
          },
          ticks: { ...TICK_STYLE, font: textFont(sizes.tick, 300), padding: 8 },
          border: { color: AXIS_BORDER_COLOUR, dash: GRID_DASH },
          grid: { color: GRID_COLOUR, drawTicks: false },
        },
        y: {
          title: {
            display: Boolean(yTitle),
            text: yTitle,
            ...titleStyle(sizes.title),
            padding: { bottom: 4 },
          },
          ticks: {
            ...TICK_STYLE,
            font: textFont(sizes.tick, 300),
            padding: 6,
            callback: (value) =>
              typeof value === "number" ? COMPACT_NUMBER.format(value) : value,
          },
          border: { color: AXIS_BORDER_COLOUR, dash: GRID_DASH },
          grid: { color: GRID_COLOUR, tickLength: 9, tickBorderDash: GRID_DASH },
        },
      },
      plugins: {
        legend: {
          display: legendPosition !== "none",
          position: legendPosition === "none" ? "top" : legendPosition,
          // A zero-height box draws as a line, and keeps the dash of dashed series.
          labels: {
            boxWidth: 28,
            boxHeight: 0,
            color: "#000",
            font: textFont(sizes.legend, 400),
          },
        },
        tooltip: {
          enabled: false,
          external: createCurveTooltip({
            uiStyle,
            unit,
            valueDecimals,
            title: formatX ?? ((x) => String(x)),
          }),
        },
      },
    }),
    [
      scaleType,
      xTitle,
      yTitle,
      formatX,
      unit,
      valueDecimals,
      uiStyle,
      tooltipMode,
      legendPosition,
      sizes,
    ],
  );

  const chartRef = useRef<ChartJS<"scatter"> | null>(null);
  const markerState = useRef({ markers: markers ?? [], fontSize: tickSize });
  const plugins = useMemo(() => [markersPlugin(markerState)], []);

  useEffect(() => {
    markerState.current = { markers: markers ?? [], fontSize: tickSize };
    chartRef.current?.draw();
  }, [markers, tickSize]);

  return (
    <div style={{ position: "relative", width: "100%", height: "100%" }}>
      <Scatter ref={chartRef} data={data} options={options} plugins={plugins} />
    </div>
  );
}
