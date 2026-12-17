import { chartAriaProps, describeChart } from "../shared/accessibility";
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
import { useEffect, useMemo, useRef } from "react";
import { Scatter } from "react-chartjs-2";
import {
  DEFAULT_CURVE_COLORS,
  MAX_RAMP_SERIES,
  RAMP_COLOR_SCHEME,
  rampColours,
  AXIS_BORDER_COLOUR,
  type ChartFontSizes,
  COMPACT_NUMBER,
  DEFAULT_FONT_SIZES,
  FONT_FAMILY,
  GRID_COLOUR,
  GRID_DASH,
  TICK_STYLE,
  textFont,
  titleStyle,
  withUnit,
} from "../shared";
import { createCurveTooltip, type CurveTooltipStyle } from "./curve-tooltip";

ChartJS.register(
  LinearScale,
  LogarithmicScale,
  PointElement,
  LineElement,
  Tooltip,
  Legend,
);

export { DEFAULT_CURVE_COLORS } from "../shared";

export type CurvePoint = { x: number; y: number };

/** A point as `CurveSeries.points` accepts it: one with a missing coordinate (null, undefined, NaN) is skipped, and the line joins its neighbours. */
export type CurveInputPoint = { x: number | null | undefined; y: number | null | undefined };

export type CurveSeries = {
  id: string;
  label: string;
  color?: string;
  /** x is plotted on the x axis, y on the y axis. */
  points: readonly CurveInputPoint[];
  /** Draw the line dashed, e.g. a baseline next to a future scenario. */
  dashed?: boolean;
};

export type CurveMarker = { x: number; label: string };

export type CurveFontSizes = ChartFontSizes;

export type CurveChartProps = {
  /** Text alternative for screen readers. Default: a summary of the chart kind, axes and series names. */
  ariaLabel?: string;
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
  /** Show the tooltip on hover. Default true. */
  showTooltip?: boolean;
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
  showTooltip = true,
  tooltipMode = "point",
  fontSizes,
  legendPosition = "top",
  colorScheme,
  ariaLabel,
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
        const points = s.points.filter(
          (p): p is { x: number; y: number } => Number.isFinite(p.x) && Number.isFinite(p.y),
        );
        const empty = points.length === 0;
        return {
          label: empty ? `${s.label}: No data` : s.label,
          data: points,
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

  const yAxisTitle = withUnit(yTitle, unit);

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
            display: Boolean(yAxisTitle),
            text: yAxisTitle,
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
          external: showTooltip
            ? createCurveTooltip({
                uiStyle,
                unit,
                valueDecimals,
                title: formatX ?? ((x) => String(x)),
              })
            : undefined,
        },
      },
    }),
    [
      scaleType,
      xTitle,
      yAxisTitle,
      formatX,
      unit,
      valueDecimals,
      uiStyle,
      showTooltip,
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
    <div
      style={{ position: "relative", width: "100%", height: "100%" }}
      {...chartAriaProps(
        ariaLabel ?? describeChart({ kind: "Line chart", subject: yTitle, by: xTitle, items: series.map((s) => s.label) }),
      )}
    >
      <Scatter ref={chartRef} data={data} options={options} plugins={plugins} />
    </div>
  );
}
