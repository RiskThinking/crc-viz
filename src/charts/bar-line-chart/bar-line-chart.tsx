import { chartAriaProps, describeChart } from "../shared/accessibility";
import {
  BarController,
  BarElement,
  CategoryScale,
  Chart as ChartJS,
  Filler,
  Interaction,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  type ChartData,
  type ChartOptions,
  type InteractionItem,
  type InteractionModeFunction,
  type Plugin,
  type Scale,
} from "chart.js";
import { color as parseColor } from "d3-color";
import { useMemo } from "react";
import { Chart } from "react-chartjs-2";
import { createBarLineTooltip } from "./bar-line-tooltip";
import {
  AXIS_BORDER_COLOUR,
  type ChartFontSizes,
  type ChartTooltipStyle,
  COMPACT_NUMBER,
  DEFAULT_FONT_SIZES,
  GRID_COLOUR,
  GRID_DASH,
  TICK_STYLE,
  textFont,
  titleStyle,
  DEFAULT_CURVE_COLORS,
  MAX_RAMP_SERIES,
  RAMP_COLOR_SCHEME,
  rampColours,
  type ReferenceLine,
  referenceLinesPlugin,
  legendGapPlugin,
  withUnit,
} from "../shared";

ChartJS.register(
  CategoryScale,
  LinearScale,
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
  Legend,
  Filler,
);

declare module "chart.js" {
  interface InteractionModeMap {
    barLineCategory: InteractionModeFunction;
    barLinePoint: InteractionModeFunction;
  }
}

// Hovering a category band picks every series' element at that category's
// index. The built-in "index" mode picks the index of the nearest element,
// which for a stepped line (whose points sit on the bar edges) can be the
// neighbouring category.
Interaction.modes.barLineCategory = (chart, event) => {
  const axis = chart.options.indexAxis === "y" ? "y" : "x";
  const scale = chart.scales[axis];
  if (!scale || !chart.isPointInArea({ x: event.x as number, y: event.y as number })) {
    return [];
  }
  const count = chart.data.labels?.length ?? 0;
  const value = scale.getValueForPixel((axis === "x" ? event.x : event.y) as number) as number;
  // The edgePadding space past the first and last bands belongs to no category.
  if (count === 0 || value < -0.5 || value > count - 0.5) return [];
  // The very edge of the last band rounds one past it.
  const index = Math.max(0, Math.min(Math.round(value), count - 1));
  const items: InteractionItem[] = [];
  chart.data.datasets.forEach((_, datasetIndex) => {
    if (!chart.isDatasetVisible(datasetIndex)) return;
    const element = chart.getDatasetMeta(datasetIndex).data[index];
    if (element) items.push({ element, datasetIndex, index });
  });
  return items;
};

// The one bar or line point under the pointer, for tooltips that describe only
// the hovered feature. Stepped lines have no points to hover, so they only
// show up in the category tooltip.
Interaction.modes.barLinePoint = (chart, event, options, useFinalPosition) => {
  const inCategory = Interaction.modes.barLineCategory(chart, event, options, useFinalPosition);
  const hit = (item: InteractionItem) => {
    const dataset = chart.data.datasets[item.datasetIndex] as { stepOutline?: boolean };
    // Bars and points both implement inRange; the base Element type does not declare it.
    const element = item.element as unknown as {
      inRange: (x: number, y: number, useFinalPosition?: boolean) => boolean;
    };
    return (
      !dataset.stepOutline &&
      element.inRange(event.x as number, event.y as number, useFinalPosition)
    );
  };
  // Lines are drawn over the bars, so check them first.
  const lines = inCategory.filter((item) => chart.data.datasets[item.datasetIndex].type === "line");
  const bars = inCategory.filter((item) => chart.data.datasets[item.datasetIndex].type !== "line");
  const found = [...lines, ...bars].find(hit);
  return found ? [found] : [];
};

export type BarSeries = {
  id: string;
  label: string;
  /**
   * One colour for the series, or one per category (e.g. a risk ramp across
   * the bins). The legend swatch shows the first.
   */
  color?: string | readonly string[];
  /** Bar opacity from 0 to 1, so overlapping bars and lines stay readable. Default 1. */
  opacity?: number;
  /** Outline colour of each bar. Default: the bar colour, which hides the outline. */
  borderColor?: string;
  /** Outline width in px. Default 0. A thin white outline separates overlapping bars. */
  borderWidth?: number;
  /** One value per category, in category order. A missing value (null, undefined, NaN) leaves a gap. */
  values: (number | null | undefined)[];
};

export type LineSeries = {
  id: string;
  label: string;
  color?: string;
  /** One value per category, in category order. A missing value (null, undefined, NaN) leaves a gap. */
  values: (number | null | undefined)[];
  /** Draw the line dashed. */
  dashed?: boolean;
  /**
   * Draw a step outline that follows the bar tops: each value holds across the
   * full width of its category, so the steps sit on the bar edges, as in a
   * histogram outline. Without it, the line joins the bar centres.
   */
  stepped?: boolean;
  /** Fill under the line with a translucent tint of its colour. */
  fill?: boolean;
};

export type BarLineChartProps = {
  /** Text alternative for screen readers. Default: a summary of the chart kind, axes and series names. */
  ariaLabel?: string;
  /** Category labels along the category axis, shared by every bar and line series. */
  categories: string[];
  /** Bar series. Several are drawn side by side within each category. */
  bars: BarSeries[];
  /** Lines drawn over the bars, on the same value axis (e.g. a cumulative total). */
  lines?: LineSeries[];
  /** "vertical" puts categories on the x axis; "horizontal" on the y axis. Default "vertical". */
  orientation?: "vertical" | "horizontal";
  /** Stack the bar series within each category instead of placing them side by side. Lines stay unstacked. Default false. */
  stacked?: boolean;
  /**
   * Share of each category's width taken by the bars, from 0 to 1. Several bar
   * series split it between them. Default 0.8; use 1 for a histogram look.
   */
  barWidth?: number;
  /**
   * Share of its slot that each bar fills, from 0 to 1. 1 makes neighbouring
   * bars touch, so any gap between them comes from `borderWidth`. Default 0.95.
   */
  barPercentage?: number;
  /**
   * Empty space before the first and after the last category, in category
   * widths, so the bars do not touch the axes. 0 turns it off. Default 0.25.
   */
  edgePadding?: number;
  /**
   * Gap in px between the bars and the category axis, the same in both
   * orientations. Zero stays on its gridline; only the axis moves. Ignored
   * when data goes below zero. 0 turns it off. Default 3.
   */
  baselineGap?: number;
  /**
   * Draw the bar series on top of one another, each at full category width,
   * instead of side by side. Pair with `opacity` so they stay readable, as in
   * an overlaid histogram. Default false.
   */
  overlap?: boolean;
  /**
   * Vertical (or, horizontal orientation, horizontal) lines across the plot,
   * positioned in category-index units: 0 is the centre of the first category,
   * 0.5 the edge between the first and second, and fractions in between work.
   */
  referenceLines?: ReferenceLine[];
  /**
   * Show at most this many category labels, skipping evenly. Without it every
   * category is labelled, which suits a handful of categories but not dozens
   * of histogram bins.
   */
  maxCategoryTicks?: number;
  /** Extra space in px between the legend and the plot. Default 0. */
  legendGap?: number;
  /** Show the tooltip on hover. Default true. */
  showTooltip?: boolean;
  /** Show the tick marks on the x axis, beside its labels. Default false. */
  showXTicks?: boolean;
  /** Show the tick marks on the y axis, beside its labels. Default false. */
  showYTicks?: boolean;
  /**
   * "point" shows only the hovered bar or line point; "category" shows every
   * series at the hovered category, including stepped lines, which have no
   * points to hover. Default "point".
   */
  tooltipMode?: "point" | "category";
  /** Appended to value-axis tick labels, e.g. "%". */
  valueTickSuffix?: string;
  /** Title of the category axis. */
  categoryTitle?: string;
  /** Title of the value axis. */
  valueTitle?: string;
  /** Shown after the value in the tooltip, e.g. "m" or "%". */
  unit?: string;
  /** Round tooltip values down to this many decimals (0 = whole number). */
  valueDecimals?: number;
  /** Text sizes in px. Defaults: tick 13, title 14, legend 14. */
  fontSizes?: ChartFontSizes;
  /** Where the legend sits, or "none" to hide it. Default "top". */
  legendPosition?: "top" | "bottom" | "left" | "right" | "none";
  /** Tooltip theme, as on the map tooltip. Default "dark". */
  uiStyle?: ChartTooltipStyle;
  /**
   * Colours for bar series that set no `color`: a scheme id from the map's
   * colour schemes or an explicit list of colours, spread along the ramp in
   * order. Without it, up to three bar series use the "softBlue" ramp and
   * four or more take the default categorical palette. Lines without a
   * `color` take the palette after its first (blue) entry, so they stand out
   * from blue bars.
   */
  colorScheme?: string | readonly string[];
  /** Called with the category index and label when a bar or line point is clicked. */
  onCategoryClick?: (index: number, category: string) => void;
};

// The palette's first colour is the bars' blue, so lines start at the second.
const LINE_COLORS = DEFAULT_CURVE_COLORS.slice(1);

// Draws datasets marked `stepOutline`: each value holds across its whole
// category band, so the steps sit on the bar edges. The tint goes behind the
// bars (so they keep their colour) and the outline goes in front of them.
function drawStepOutline(chart: ChartJS, datasetIndex: number, part: "fill" | "outline") {
  {
    const dataset = chart.data.datasets[datasetIndex] as unknown as {
      stepOutline?: boolean;
      data: (number | null)[];
      borderColor: string;
      tint?: string;
      borderWidth: number;
      borderDash?: number[];
    };
    if (!dataset.stepOutline) return;
    const horizontal = chart.options.indexAxis === "y";
    const categoryScale = chart.scales[horizontal ? "y" : "x"];
    const valueScale = chart.scales[horizontal ? "x" : "y"];
    const { chartArea, ctx } = chart;
    const count = dataset.data.length;
    if (!categoryScale || !valueScale || count === 0) return;
    const centre = (i: number) => categoryScale.getPixelForValue(i);
    // Pixel direction of increasing category index, and half a band. The scale
    // accepts positions past the last category, so one category still gets its
    // real band (the axis is wider than the data when edgePadding is set).
    const bandStep = centre(1) - centre(0);
    const direction = bandStep < 0 ? -1 : 1;
    const half = Math.abs(bandStep) / 2;
    const base = valueScale.getPixelForValue(0);
    const at = (along: number, value: number) =>
      horizontal ? { x: value, y: along } : { x: along, y: value };

    // Split at missing values so each run is its own outline.
    const runs: { start: number; end: number }[] = [];
    let runStart = -1;
    for (let i = 0; i <= count; i++) {
      const present = i < count && dataset.data[i] != null;
      if (present && runStart < 0) runStart = i;
      if (!present && runStart >= 0) {
        runs.push({ start: runStart, end: i - 1 });
        runStart = -1;
      }
    }

    ctx.save();
    ctx.beginPath();
    ctx.rect(chartArea.left, chartArea.top, chartArea.width, chartArea.height);
    ctx.clip();
    for (const { start, end } of runs) {
      const top: { x: number; y: number }[] = [];
      for (let i = start; i <= end; i++) {
        const v = valueScale.getPixelForValue(dataset.data[i] as number);
        top.push(at(centre(i) - direction * half, v), at(centre(i) + direction * half, v));
      }
      const first = top[0];
      const last = top[top.length - 1];
      if (part === "fill") {
        if (!dataset.tint) continue;
        ctx.beginPath();
        const from = at(centre(start) - direction * half, base);
        const to = at(centre(end) + direction * half, base);
        ctx.moveTo(from.x, from.y);
        for (const point of top) ctx.lineTo(point.x, point.y);
        ctx.lineTo(to.x, to.y);
        ctx.closePath();
        ctx.fillStyle = dataset.tint;
        ctx.fill();
        continue;
      }
      ctx.beginPath();
      ctx.moveTo(first.x, first.y);
      for (const point of top) ctx.lineTo(point.x, point.y);
      ctx.lineTo(last.x, last.y);
      ctx.strokeStyle = dataset.borderColor;
      ctx.lineWidth = dataset.borderWidth;
      ctx.setLineDash(dataset.borderDash ?? []);
      ctx.lineJoin = "miter";
      ctx.stroke();
    }
    ctx.restore();
  }
}

const stepOutlinePlugin: Plugin = {
  id: "barLineStepOutline",
  beforeDatasetsDraw(chart) {
    chart.data.datasets.forEach((_, i) => {
      if (chart.isDatasetVisible(i)) drawStepOutline(chart, i, "fill");
    });
  },
  afterDatasetsDraw(chart) {
    chart.data.datasets.forEach((_, i) => {
      if (chart.isDatasetVisible(i)) drawStepOutline(chart, i, "outline");
    });
  },
};

// Bars coloured per category (e.g. a risk ramp) get the whole ramp as a
// gradient in their legend swatch. Chart.js legend boxes only take a flat
// colour, so paint the gradient over the swatch once the legend is drawn.
const legendRampPlugin: Plugin = {
  id: "barLineLegendRamp",
  afterDraw(chart) {
    const legend = chart.legend;
    if (!legend || !legend.options.display) return;
    const { boxWidth, boxHeight, font } = legend.options.labels;
    const fontSize = (font as { size?: number } | undefined)?.size ?? 14;
    const { ctx } = chart;
    // Chart.js sets these when it lays out the legend, but does not type them.
    const hitBoxes = (legend as unknown as { legendHitBoxes: { left: number; top: number }[] })
      .legendHitBoxes;
    legend.legendItems?.forEach((item, i) => {
      const dataset = chart.data.datasets[item.datasetIndex ?? -1];
      const colours = dataset?.backgroundColor;
      const box = hitBoxes?.[i];
      if (!box || !Array.isArray(colours) || colours.length < 2 || item.hidden) return;
      const top = box.top + fontSize / 2 - boxHeight / 2;
      const gradient = ctx.createLinearGradient(box.left, 0, box.left + boxWidth, 0);
      colours.forEach((colour, index) => {
        gradient.addColorStop(index / (colours.length - 1), String(colour));
      });
      ctx.save();
      ctx.fillStyle = gradient;
      ctx.fillRect(box.left, top, boxWidth, boxHeight);
      ctx.restore();
    });
  },
};

const PLUGINS = [stepOutlinePlugin, legendRampPlugin, referenceLinesPlugin, legendGapPlugin];

export function BarLineChart({
  categories,
  bars,
  lines = [],
  orientation = "vertical",
  stacked = false,
  barWidth = 0.8,
  barPercentage = 0.95,
  edgePadding = 0.25,
  baselineGap = 3,
  overlap = false,
  showTooltip = true,
  legendGap = 0,
  referenceLines,
  maxCategoryTicks,
  valueTickSuffix = "",
  tooltipMode = "point",
  showXTicks = false,
  showYTicks = false,
  categoryTitle,
  valueTitle,
  unit,
  valueDecimals,
  uiStyle = "dark",
  ariaLabel,
  fontSizes,
  legendPosition = "top",
  colorScheme,
  onCategoryClick,
}: BarLineChartProps) {
  const horizontal = orientation === "horizontal";

  const data = useMemo<ChartData<"bar" | "line">>(() => {
    const ramp = rampColours(
      colorScheme ?? (bars.length <= MAX_RAMP_SERIES ? RAMP_COLOR_SCHEME : undefined),
      bars.length,
    );
    const withOpacity = (c: string, opacity: number | undefined) =>
      opacity === undefined || opacity >= 1
        ? c
        : (parseColor(c)?.copy({ opacity }).formatRgb() ?? c);
    // Chart.js sizes a lone category's bars from the whole axis, not from its
    // band, so shrink them by the edge padding to match charts with many categories.
    const singleCategoryScale =
      categories.length === 1 && edgePadding > 0 ? 1 / (1 + 2 * edgePadding) : 1;
    const barSets = bars.map((s, index) => {
      const fallback =
        ramp?.[index] ?? DEFAULT_CURVE_COLORS[index % DEFAULT_CURVE_COLORS.length];
      const colour =
        typeof s.color === "string" || s.color === undefined
          ? withOpacity(s.color ?? fallback, s.opacity)
          : s.color.map((c) => withOpacity(c, s.opacity));
      return {
        type: "bar" as const,
        label: s.label,
        data: s.values.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)),
        backgroundColor: colour,
        borderColor: s.borderColor ?? colour,
        borderWidth: s.borderWidth ?? 0,
        categoryPercentage: singleCategoryScale * barWidth,
        barPercentage,
        ...(overlap ? { grouped: false } : {}),
        // Lines are drawn on top of the bars.
        order: 1,
      };
    });
    const lineSets = lines.map((s, index) => {
      const lineColor = s.color ?? LINE_COLORS[index % LINE_COLORS.length];
      const tint = parseColor(lineColor)?.copy({ opacity: 0.3 }).formatRgb() ?? lineColor;
      return {
        type: "line" as const,
        label: s.label,
        data: s.values.map((v) => (typeof v === "number" && Number.isFinite(v) ? v : null)),
        indexAxis: horizontal ? ("y" as const) : ("x" as const),
        // A stepped line is drawn by `stepOutlinePlugin`; the dataset still
        // supplies the legend entry, tooltip row and hover.
        stepOutline: Boolean(s.stepped),
        showLine: !s.stepped,
        fill: s.fill && !s.stepped ? ("origin" as const) : false,
        borderColor: lineColor,
        backgroundColor: s.fill ? tint : lineColor,
        borderDash: s.dashed ? [6, 4] : [],
        borderWidth: 2,
        pointRadius: s.stepped ? 0 : 3,
        pointHoverRadius: s.stepped ? 0 : 5,
        tint: s.fill ? tint : undefined,
        tension: 0,
        order: 0,
        // When the value axis is stacked, each line gets its own stack so
        // lines never add onto one another.
        ...(stacked ? { stack: s.id } : {}),
      };
    });
    return { labels: categories, datasets: [...barSets, ...lineSets] };
  }, [categories, bars, lines, colorScheme, horizontal, barWidth, barPercentage, stacked, edgePadding, overlap]);

  const tickSize = fontSizes?.tick ?? DEFAULT_FONT_SIZES.tick;
  const titleSize = fontSizes?.title ?? DEFAULT_FONT_SIZES.title;
  const legendSize = fontSizes?.legend ?? DEFAULT_FONT_SIZES.legend;

  const options = useMemo<ChartOptions<"bar" | "line">>(() => {
    // x and y are the physical axes; which one carries the categories depends
    // on the orientation.
    const valueAxisTitle = withUnit(valueTitle, unit);
    const categoryTicks = horizontal ? showYTicks : showXTicks;
    const valueTicks = horizontal ? showXTicks : showYTicks;
    const categoryAxis = {
      type: "category" as const,
      stacked,
      // Horizontal: Chart.js already lists the first category at the top.
      title: {
        display: Boolean(categoryTitle),
        text: categoryTitle,
        ...titleStyle(titleSize),
      },
      ticks: {
        ...TICK_STYLE,
        font: textFont(tickSize, 300),
        padding: 8,
        autoSkip: maxCategoryTicks !== undefined,
        ...(maxCategoryTicks !== undefined ? { maxTicksLimit: maxCategoryTicks } : {}),
      },
      border: { color: AXIS_BORDER_COLOUR },
      // No gridlines on the category axis; its tick marks are drawn by the
      // grid, so keep the grid on but only for the marks.
      grid: {
        display: categoryTicks,
        drawOnChartArea: false,
        drawTicks: categoryTicks,
        tickLength: 6,
      },
      // Widen the axis past the first and last category. The category scale
      // derives its range from the label count, so after it builds the ticks
      // (one per category, on whole positions) set the range directly. The
      // bands are offset by half a category, as for bars.
      afterBuildTicks: (scale: Scale) => {
        if (edgePadding > 0 && categories.length > 0) {
          const category = scale as Scale & { _startValue: number; _valueRange: number };
          category._startValue = -0.5 - edgePadding;
          category._valueRange = categories.length + 2 * edgePadding;
        }
      },
    };
    const valueAxis = {
      type: "linear" as const,
      stacked,
      beginAtZero: true,
      title: {
        display: Boolean(valueAxisTitle),
        text: valueAxisTitle,
        ...titleStyle(titleSize),
      },
      ticks: {
        ...TICK_STYLE,
        font: textFont(tickSize, 300),
        padding: 6,
        callback: (value: string | number) =>
          typeof value === "number"
            ? `${COMPACT_NUMBER.format(value)}${valueTickSuffix}`
            : value,
      },
      border: { color: AXIS_BORDER_COLOUR, dash: GRID_DASH },
      grid: {
        // No line at zero: with the baseline gap it floats just above the
        // axis and clutters the bars.
        color: (context: { tick?: { value: number } }) =>
          context.tick?.value === 0 ? "transparent" : GRID_COLOUR,
        drawTicks: valueTicks,
        tickLength: 9,
        tickBorderDash: GRID_DASH,
      },
      // Move the axis a little below zero so bars float just off it. Done
      // after the ticks are built, or Chart.js rounds the gap up to a full
      // tick step.
      afterBuildTicks: (scale: Scale) => {
        if (baselineGap > 0 && scale.min >= 0 && scale.max > 0) {
          // Axis length before layout is known, so estimate it from the chart.
          const { chart } = scale;
          const length =
            (scale.isHorizontal() ? chart.width : chart.height) - 2 * baselineGap;
          if (length > 0) scale.min = -scale.max * (baselineGap / length);
        }
      },
    };
    return {
      responsive: true,
      maintainAspectRatio: false,
      indexAxis: horizontal ? "y" : "x",
      interaction: {
        mode: tooltipMode === "category" ? "barLineCategory" : "barLinePoint",
        intersect: false,
      },
      scales: horizontal ? { y: categoryAxis, x: valueAxis } : { x: categoryAxis, y: valueAxis },
      plugins: {
        legend: {
          display: legendPosition !== "none",
          position: legendPosition === "none" ? "top" : legendPosition,
          labels: {
            usePointStyle: true,
            // Keep the order the series were given in, bars first.
            sort: (a, b) => (a.datasetIndex ?? 0) - (b.datasetIndex ?? 0),
            boxWidth: 38,
            boxHeight: 10,
            pointStyleWidth: 38,
            color: "#000",
            font: textFont(legendSize, 400),
            // Boxes for bars and filled lines, a short stroke for plain lines.
            generateLabels: (chart) =>
              ChartJS.defaults.plugins.legend.labels.generateLabels(chart).map((item) => {
                const dataset = chart.data.datasets[item.datasetIndex ?? 0];
                // A filled line has a tint: `fill` for ordinary lines, `tint` for
                // stepped ones, whose fill is drawn by stepOutlinePlugin and so
                // leaves `fill` false.
                const filled = Boolean(
                  (dataset as { fill?: unknown; tint?: unknown }).fill ||
                    (dataset as { tint?: unknown }).tint,
                );
                const plainLine = dataset?.type === "line" && !filled;
                // Bars coloured per category show their first colour.
                const fill = Array.isArray(dataset?.backgroundColor)
                  ? dataset.backgroundColor[0]
                  : item.fillStyle;
                return {
                  ...item,
                  fillStyle: fill,
                  strokeStyle: dataset?.type === "bar" ? fill : item.strokeStyle,
                  pointStyle: plainLine ? "line" : "rect",
                };
              }),
          },
        },
        legendGap,
        referenceLines: {
          lines: referenceLines,
          axis: horizontal ? "y" : "x",
          fontSize: tickSize,
        },
        tooltip: {
          enabled: false,
          external: showTooltip
            ? createBarLineTooltip({
                uiStyle,
                orientation,
                anchorOnCategory: tooltipMode === "category",
                unit,
                valueDecimals,
              })
            : undefined,
        },
      },
      onClick: (_, elements) => {
        if (onCategoryClick && elements.length > 0) {
          const index = elements[0].index;
          onCategoryClick(index, categories[index]);
        }
      },
      onHover: (event, elements) => {
        const target = event.native?.target as HTMLElement | undefined;
        if (target) {
          target.style.cursor = onCategoryClick && elements.length > 0 ? "pointer" : "default";
        }
      },
    };
  }, [
    categories,
    horizontal,
    orientation,
    stacked,
    categoryTitle,
    valueTitle,
    unit,
    valueDecimals,
    valueTickSuffix,
    tooltipMode,
    showXTicks,
    showYTicks,
    edgePadding,
    baselineGap,
    referenceLines,
    maxCategoryTicks,
    showTooltip,
    legendGap,
    uiStyle,
    legendPosition,
    tickSize,
    titleSize,
    legendSize,
    onCategoryClick,
  ]);

  return (
    <div
      style={{ position: "relative", width: "100%", height: "100%" }}
      {...chartAriaProps(
        ariaLabel ??
          describeChart({
            kind: lines.length > 0 ? "Bar and line chart" : "Bar chart",
            subject: valueTitle,
            by: categoryTitle,
            items: [...bars, ...lines].map((s) => s.label),
            detail: `${categories.length} ${categories.length === 1 ? "category" : "categories"}`,
          }),
      )}
    >
      <Chart
        // Remount on orientation change: Chart.js keeps each dataset's parsed
        // {x, y} values, so swapping axes in place makes them read each other.
        key={orientation}
        type="bar"
        data={data}
        options={options}
        plugins={PLUGINS}
      />
    </div>
  );
}
