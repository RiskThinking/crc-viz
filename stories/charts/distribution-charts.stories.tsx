import type { Meta, StoryObj } from "@storybook/react";

import { DensityAreaChart, HistogramChart, RidgelineChart } from "../../src/charts";

const meta = {
  title: "charts/Distribution",
  parameters: { layout: "padded" },
  decorators: [
    (Story) => (
      <div style={{ height: 420, padding: 16 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta;

export default meta;

type Story = StoryObj<typeof meta>;

// Illustrative samples: seeded normal draws, so the stories are stable.
function sample(n: number, mean: number, sd: number, seed: number): number[] {
  let state = seed;
  const rand = () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return (state + 1) / 4294967297;
  };
  return Array.from({ length: n }, () => {
    const z = Math.sqrt(-2 * Math.log(rand())) * Math.cos(2 * Math.PI * rand());
    return Math.max(0, mean + sd * z);
  });
}

const series = [
  { id: "a", label: "Series A", values: sample(300, 12, 4, 1), percentile: 12, color: "#37bed6" },
  { id: "b", label: "Series B", values: sample(300, 18, 5, 2), percentile: 18, color: "#6DD58C" },
  { id: "c", label: "Series C", values: sample(300, 30, 8, 3), percentile: 30, color: "#E8714A" },
];

const common = { series, unit: "units", baseline: 9, xTitle: "Value (units)" };

export const DensityArea: Story = {
  render: () => <DensityAreaChart {...common} />,
};

export const Histogram: Story = {
  render: () => <HistogramChart {...common} baseValues={series[0].values} />,
};

// Hovering a bin lists every series' value in that bin, not just the hovered bar.
export const HistogramTooltipAllSeries: Story = {
  render: () => <HistogramChart {...common} baseValues={series[0].values} tooltipMode="category" />,
};

export const HistogramFlushAxes: Story = {
  render: () => (
    <HistogramChart {...common} baseValues={series[0].values} edgePadding={0} baselineGap={0} />
  ),
};

export const HistogramPercent: Story = {
  render: () => <HistogramChart {...common} baseValues={series[0].values} percent />,
};

export const NoDataSeries: Story = {
  render: () => (
    <DensityAreaChart
      {...common}
      series={[...series.slice(0, 2), { id: "c", label: "Series C", values: [] }]}
    />
  ),
};

// Seven ridges: each distribution sits a little higher and wider than the last.
const ridgeColours = ["#37bed6", "#6DD58C", "#B5D95A", "#F2C94C", "#F2994A", "#E8714A", "#C0392B"];
const ridgeSeries = Array.from({ length: 7 }, (_, i) => {
  const values = sample(300, 12 + i * 4, 4 + i * 0.9, 10 + i);
  const sorted = [...values].sort((a, b) => a - b);
  return {
    id: `s${i + 1}`,
    label: `Series ${i + 1}`,
    values,
    percentile: Math.round(sorted[Math.floor(sorted.length * 0.5)]),
    color: ridgeColours[i],
  };
});

export const Ridgeline: Story = {
  render: () => (
    <RidgelineChart {...common} series={ridgeSeries} baseline={9} />
  ),
};

export const RidgelineNoTooltip: Story = {
  render: () => (
    <RidgelineChart {...common} series={ridgeSeries} showTooltip={false} overlap={0.3} />
  ),
};

// All the distribution charts with the light tooltip. The density chart's
// tooltip is off by default, so it is turned on here.
export const LightTooltip: Story = {
  render: () => (
    <div style={{ display: "flex", flexDirection: "column", gap: 32 }}>
      <div style={{ height: 420 }}>
        <DensityAreaChart {...common} uiStyle="light" showTooltip />
      </div>
      <div style={{ height: 420 }}>
        <HistogramChart
          {...common}
          baseValues={series[0].values}
          uiStyle="light"
          tooltipMode="category"
        />
      </div>
      <div style={{ height: 420 }}>
        <RidgelineChart {...common} series={ridgeSeries} uiStyle="light" />
      </div>
    </div>
  ),
};
