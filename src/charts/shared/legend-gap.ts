import type { ChartType, Plugin } from "chart.js";

declare module "chart.js" {
  interface PluginOptionsByType<TType extends ChartType> {
    /** Extra px between the legend and the plot area. */
    legendGap?: number;
  }
}

/**
 * Adds space between the legend and the plot. Chart.js has no option for it,
 * so the legend's `fit` is wrapped to report a taller (or wider, for a side
 * legend) box. Read from `options.plugins.legendGap`.
 */
export const legendGapPlugin: Plugin = {
  id: "legendGap",
  afterInit(chart) {
    const legend = chart.legend as
      | (NonNullable<typeof chart.legend> & { __gapPatched?: boolean })
      | undefined;
    if (!legend || legend.__gapPatched) return;
    legend.__gapPatched = true;
    const fit = legend.fit.bind(legend);
    legend.fit = () => {
      fit();
      const gap = (chart.options.plugins as { legendGap?: number }).legendGap ?? 0;
      if (!gap || !legend.options.display) return;
      if (legend.isHorizontal()) legend.height += gap;
      else legend.width += gap;
    };
  },
};
