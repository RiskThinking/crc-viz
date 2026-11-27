import { createChartTooltip, type ChartTooltipStyle } from "../shared";

export type BarLineTooltipOptions = {
  uiStyle: ChartTooltipStyle;
  orientation: "vertical" | "horizontal";
  /** Hang the tooltip off the category centre (category mode) rather than the hovered element. */
  anchorOnCategory: boolean;
  unit?: string;
  /** Round values down to this many decimals (0 = whole number). */
  valueDecimals?: number;
};

/** Chart.js `external` tooltip handler for BarLineChart: one heading per category, one row per series. */
export function createBarLineTooltip({
  uiStyle,
  orientation,
  anchorOnCategory,
  unit,
  valueDecimals,
}: BarLineTooltipOptions) {
  const valueKey = orientation === "vertical" ? "y" : "x";
  return createChartTooltip<"bar" | "line">({
    uiStyle,
    unit,
    valueDecimals,
    describe: (chart, tooltip) => {
      // Missing values have no bar or point, so they get no row.
      const points = tooltip.dataPoints.filter((item) =>
        Number.isFinite(item.parsed[valueKey]),
      );
      if (points.length === 0) return null;

      // Anchor on the category centre: stepped-line points sit on bar edges,
      // so the tooltip's own averaged caret would drift.
      const categoryPixel = anchorOnCategory
        ? chart.scales[orientation === "vertical" ? "x" : "y"]?.getPixelForValue(points[0].dataIndex)
        : undefined;
      return {
        title: points[0].label,
        anchor: {
          x: orientation === "vertical" && categoryPixel !== undefined ? categoryPixel : tooltip.caretX,
          y: orientation === "horizontal" && categoryPixel !== undefined ? categoryPixel : tooltip.caretY,
        },
        rows: points.map((item) => {
          const isLine = item.dataset.type === "line";
          const raw = isLine ? item.dataset.borderColor : item.dataset.backgroundColor;
          const dashed =
            isLine &&
            Array.isArray(item.dataset.borderDash) &&
            item.dataset.borderDash.length > 0;
          return {
            label: item.dataset.label ?? "",
            value: item.parsed[valueKey] as number,
            color: String((Array.isArray(raw) ? raw[item.dataIndex] : raw) ?? "#888"),
            swatch: isLine
              ? dashed
                ? ("dashed-line" as const)
                : ("line" as const)
              : ("square" as const),
          };
        }),
      };
    },
  });
}
