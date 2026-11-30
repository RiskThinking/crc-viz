import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";

import { BarLineChart } from "../../src/charts";
import { ResizableBox } from "./resizable-box";

const meta = {
  title: "charts/BarLineChart",
  component: BarLineChart,
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ height: 420, padding: 16 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof BarLineChart>;

export default meta;

type Story = StoryObj<typeof meta>;

// Illustrative data: share of assets per loss band.
const categories = ["0-10%", "10-20%", "20-30%", "30-40%", "40-50%", "50-60%"];
const share2050 = [42, 27, 15, 9, 5, 2];
const share2090 = [30, 28, 20, 12, 7, 3];
// Benchmark shares on the same scale as the bars.
const benchmark2050 = [35, 30, 18, 10, 5, 2];
const benchmark2090 = [26, 27, 22, 14, 8, 3];

export const BarsAndLine: Story = {
  args: {
    categories,
    bars: [{ id: "2050", label: "2050", values: share2050 }],
    lines: [{ id: "bench", label: "Benchmark", values: benchmark2050 }],
    categoryTitle: "Loss band",
    valueTitle: "Share of assets",
    unit: "%",
    valueDecimals: 0,
  },
};

// As in the Velo distribution chart: bars for the focus entity, and a stepped,
// filled outline for a benchmark whose steps sit on the bar edges.
export const SteppedBenchmarkLine: Story = {
  args: {
    categories,
    bars: [{ id: "focus", label: "Portfolio", values: share2050 }],
    lines: [
      {
        id: "benchmark",
        label: "Benchmark",
        values: benchmark2090,
        stepped: true,
        fill: true,
        color: "#0d9488",
      },
    ],
    categoryTitle: "Loss band",
    valueTitle: "Share of assets",
    unit: "%",
    valueDecimals: 0,
  },
};

// Matches the Velo "tail risk asset damage" distribution: bars coloured per bin,
// translucent and touching, over a stepped benchmark outline.
const bins = Array.from({ length: 20 }, (_, i) => `${i * 5}-${i * 5 + 5}%`);
const entityShares = [1, 1.6, 11.3, 33.8, 32.6, 11.3, 3.6, 1.4, 0.8, 1.2, 0.6, 0.4, 0, 0, 0.2, 0.5, 1, 1.8, 2.6, 4];
const benchmarkShares = [6, 2.5, 1.4, 4.5, 13.8, 18.2, 22.2, 21.8, 12.9, 4, 1, 0.5, 0.3, 0.2, 0.4, 0.8, 1.5, 2.2, 3.5, 5];
const binRamp = [
  "#f9d5b8", "#f6c4a0", "#f3b48a", "#eda782", "#ea9568", "#e47e55", "#e06a45", "#dc5a38", "#d84f30", "#cf4a2c",
  "#c24a30", "#b94a35", "#b04a3a", "#a74a3e", "#9e4a42", "#954a46", "#8c4a4a", "#83494d", "#7a4950", "#714853",
];

export const HistogramBenchmark: Story = {
  args: {
    categories: bins,
    bars: [{ id: "entity", label: "Entity", values: entityShares, color: binRamp, opacity: 0.75 }],
    lines: [
      {
        id: "benchmark",
        label: "Benchmark",
        values: benchmarkShares,
        stepped: true,
        fill: true,
        color: "#4a9fcf",
      },
    ],
    barWidth: 0.93,
    valueTickSuffix: "%",
    categoryTitle: "Tail Risk Asset Damage",
    valueTitle: "Share of assets",
    unit: "%",
    valueDecimals: 1,
  },
};

export const SteppedBenchmarkLineHorizontal: Story = {
  args: { ...SteppedBenchmarkLine.args, orientation: "horizontal" },
};

export const MultipleSeries: Story = {
  args: {
    categories,
    bars: [
      { id: "2050", label: "2050", values: share2050 },
      { id: "2090", label: "2090", values: share2090 },
    ],
    lines: [
      { id: "bench2050", label: "Benchmark 2050", values: benchmark2050 },
      { id: "bench2090", label: "Benchmark 2090", values: benchmark2090, dashed: true },
    ],
    categoryTitle: "Loss band",
    valueTitle: "Share of assets",
    unit: "%",
    valueDecimals: 0,
  },
};

export const Horizontal: Story = {
  args: { ...MultipleSeries.args, orientation: "horizontal" },
};

export const Stacked: Story = {
  args: { ...MultipleSeries.args, stacked: true, lines: [] },
};

export const StackedHorizontalWithLine: Story = {
  args: {
    ...MultipleSeries.args,
    stacked: true,
    orientation: "horizontal",
    lines: [
      {
        id: "total",
        label: "Total",
        values: share2050.map((v, i) => v + share2090[i]),
      },
    ],
  },
};

export const BarsOnly: Story = {
  args: { ...MultipleSeries.args, lines: [] },
};

export const MissingValues: Story = {
  args: {
    ...MultipleSeries.args,
    bars: [
      { id: "2050", label: "2050", values: share2050 },
      { id: "2090", label: "2090", values: [30, null, 20, 12, null, 3] },
    ],
  },
};

export const Clickable: Story = {
  args: {
    ...BarsAndLine.args,
    onCategoryClick: (index, category) => alert(`${index}: ${category}`),
  },
};

export const LightTooltipLegendRight: Story = {
  args: { ...MultipleSeries.args, uiStyle: "light", legendPosition: "right" },
};

export const NoAxisGaps: Story = {
  args: { ...HistogramBenchmark.args, edgePadding: 0, baselineGap: 0 },
};

export const AxisTicks: Story = {
  args: { ...HistogramBenchmark.args, showXTicks: true, showYTicks: true },
};

export const TooltipAllSeries: Story = {
  args: { ...MultipleSeries.args, tooltipMode: "category" },
};

// Stepped lines have no points to hover, so this is the only mode that lists them.
export const TooltipAllSeriesStepped: Story = {
  args: { ...HistogramBenchmark.args, tooltipMode: "category" },
};

// Drag the bottom-right corner to resize: the chart fills whatever box it is in.
export const Responsive: Story = {
  args: { ...MultipleSeries.args },
  decorators: [
    (Story) => (
      <ResizableBox width={720} height={420} minWidth={280} minHeight={220}>
        <Story />
      </ResizableBox>
    ),
  ],
};

// Regression: toggling orientation on a mounted chart must re-render correctly.
export const OrientationToggle: Story = {
  args: { ...MultipleSeries.args },
  render: function Render(args) {
    const [orientation, setOrientation] = useState<"vertical" | "horizontal">(
      "vertical",
    );
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <div
          role="group"
          aria-label="Orientation"
          style={{
            alignSelf: "flex-start",
            display: "inline-flex",
            padding: 3,
            marginBottom: 12,
            gap: 2,
            background: "#eef0f3",
            borderRadius: 8,
            font: "500 13px system-ui, sans-serif",
          }}
        >
          {(["vertical", "horizontal"] as const).map((value) => {
            const active = orientation === value;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setOrientation(value)}
                style={{
                  padding: "6px 14px",
                  border: 0,
                  borderRadius: 6,
                  cursor: "pointer",
                  font: "inherit",
                  textTransform: "capitalize",
                  color: active ? "#111827" : "#6b7280",
                  background: active ? "#fff" : "transparent",
                  boxShadow: active ? "0 1px 2px rgba(0,0,0,.15)" : "none",
                  transition: "background .15s, color .15s",
                }}
              >
                {value}
              </button>
            );
          })}
        </div>
        <div style={{ flex: 1, minHeight: 0 }}>
          <BarLineChart {...args} orientation={orientation} />
        </div>
      </div>
    );
  },
};
