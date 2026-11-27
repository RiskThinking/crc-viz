import type { Meta, StoryObj } from "@storybook/react";

import { CurveChart } from "../../src/charts";
import { ResizableBox } from "./resizable-box";
import baselineVsFuture from "./data/baseline-vs-future.json";
import floodCells from "./data/flood-cells.json";
import heatHorizons from "./data/heat-horizons.json";

const meta = {
  title: "charts/CurveChart",
  component: CurveChart,
  parameters: { layout: "padded" },
  args: {
    xScale: "log",
    formatX: (x: number) => `${x}-year return period`,
  },
  decorators: [
    (Story) => (
      <div style={{ height: 420, padding: 16 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof CurveChart>;

export default meta;

type Story = StoryObj<typeof meta>;

// Three horizons. The 2070 series is the mean of 2050 and 2090 (illustrative),
// because the sample data has only those two.
const [heat2050, heat2090] = heatHorizons.series;
const heat2070 = {
  id: "2070",
  label: "2070 (SSP5-8.5)",
  points: heat2050.points.map((point, index) => ({
    x: point.x,
    y: (point.y + heat2090.points[index].y) / 2,
  })),
};

export const CrcStyledSeries: Story = {
  name: "CRC-styled series",
  args: {
    series: [heat2050, heat2070, heat2090],
    xTitle: heatHorizons.xTitle,
    yTitle: heatHorizons.yTitle,
    unit: "days / year",
    valueDecimals: 0,
    // Two steps of the map's heat ramp (HAZARD_COLOURS.heatFire); the middle
    // series takes the colour between them.
    colorScheme: ["#EF834D", "#A72511"],
  },
};

export const ManySeries: Story = {
  args: {
    series: floodCells.series,
    xTitle: floodCells.xTitle,
    yTitle: floodCells.yTitle,
    unit: "m",
  },
};

export const BaselineVsFuture: Story = {
  args: {
    series: baselineVsFuture.series,
    xTitle: baselineVsFuture.xTitle,
    yTitle: baselineVsFuture.yTitle,
    unit: "m",
  },
};

export const WithMarker: Story = {
  args: {
    ...BaselineVsFuture.args,
    markers: [{ x: 100, label: "100-year" }],
  },
};

export const LargeValues: Story = {
  args: {
    series: baselineVsFuture.series.map((series) => ({
      ...series,
      points: series.points.map((point) => ({
        ...point,
        y: point.y * 14_000_000,
      })),
    })),
    xTitle: baselineVsFuture.xTitle,
    yTitle: "Expected loss (USD)",
    unit: "USD",
    valueDecimals: 0,
  },
};

export const LinearAxis: Story = {
  args: { ...CrcStyledSeries.args, xScale: "linear", formatX: undefined },
};

export const NoData: Story = {
  args: {
    series: [
      { id: "empty", label: "Scenario A", points: [] },
      ...baselineVsFuture.series,
    ],
    xTitle: baselineVsFuture.xTitle,
    yTitle: baselineVsFuture.yTitle,
    unit: "m",
  },
};

export const LightTooltip: Story = {
  args: { ...CrcStyledSeries.args, uiStyle: "light" },
};

export const TooltipAllSeries: Story = {
  args: { ...ManySeries.args, tooltipMode: "x" },
};

export const LegendRight: Story = {
  args: { ...BaselineVsFuture.args, legendPosition: "right" },
};

export const NoLegend: Story = {
  args: { ...BaselineVsFuture.args, legendPosition: "none" },
};

// Drag the bottom-right corner to resize: the chart fills whatever box it is in.
export const Responsive: Story = {
  args: { ...CrcStyledSeries.args },
  decorators: [
    (Story) => (
      <ResizableBox width={720} height={420} minWidth={280} minHeight={220}>
        <Story />
      </ResizableBox>
    ),
  ],
};
