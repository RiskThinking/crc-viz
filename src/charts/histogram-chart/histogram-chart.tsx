import { describeChart } from "../shared/accessibility";
import { useMemo } from "react";
import { BarLineChart, type BarLineChartProps } from "../bar-line-chart";
import { withUnit } from "../shared";
import { buildHistogramBars, type HistogramOptions } from "./histogram";

export type HistogramChartProps = HistogramOptions &
  Pick<BarLineChartProps, "fontSizes" | "legendPosition" | "showTooltip" | "tooltipMode" | "uiStyle" | "edgePadding" | "baselineGap"> & {
    /** Title of the value (x) axis, e.g. "Rainfall (mm)". */
    xTitle?: string;
    /** Title of the y axis. Default: "Frequency", or "% of values" with `percent`. */
    yTitle?: string;
    /** Text alternative for screen readers. Default: a summary of the axis and series names. */
    ariaLabel?: string;
  };

/**
 * The Velo risk distribution histogram on BarLineChart: raw values are binned
 * and the series overlaid, with a line at each percentile. See `buildHistogramBars`.
 */
export function HistogramChart({
  series,
  unit,
  baseline,
  baseValues,
  percent,
  binWidth,
  formatBin,
  xTitle: xTitleProp,
  yTitle,
  fontSizes,
  legendPosition,
  showTooltip,
  tooltipMode,
  uiStyle,
  edgePadding,
  baselineGap,
  ariaLabel,
}: HistogramChartProps) {
  // The value axis always carries the unit, unless the title already does.
  const xTitle = withUnit(xTitleProp, unit);
  const props = useMemo(
    () => buildHistogramBars({ series, unit, baseline, baseValues, percent, binWidth, formatBin }),
    [series, unit, baseline, baseValues, percent, binWidth, formatBin],
  );
  // Percent mode plots shares, so its axis carries "%" in the title.
  const title = withUnit(yTitle ?? (percent ? "% of values" : "Frequency"), percent ? "%" : undefined) as string;
  return (
    <BarLineChart
      {...props}
      categoryTitle={xTitle}
      valueTitle={title}
      // The default percent title already says "%"; tick labels repeat it only
      // if a custom title does not.
      valueTickSuffix={percent && !title.includes("%") ? "%" : ""}
      fontSizes={fontSizes}
      legendPosition={legendPosition}
      legendGap={16}
      // Gaps to the axes; default 0.25 bins at the sides and 3px at the bottom, 0 for flush bars.
      edgePadding={edgePadding ?? props.edgePadding}
      baselineGap={baselineGap ?? props.baselineGap}
      showTooltip={showTooltip}
      // "category" lists every series at the hovered bin; "point" only the hovered bar.
      tooltipMode={tooltipMode}
      // Tooltip values are counts, or shares of each series in percent mode.
      unit={percent ? "%" : undefined}
      valueDecimals={percent ? 1 : 0}
      uiStyle={uiStyle}
      ariaLabel={
        ariaLabel ??
        describeChart({ kind: "Histogram", subject: xTitle, items: series.map((s) => s.label) })
      }
    />
  );
}
