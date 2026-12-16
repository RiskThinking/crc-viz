import type { Meta, StoryObj } from "@storybook/react";

import { CurveChart } from "../../src/charts";
import { ResizableBox } from "./resizable-box";
import baselineAndVariant from "./data/baseline-and-variant.json";
import manyCurves from "./data/many-curves.json";
import pairedCurves from "./data/paired-curves.json";

const meta = {
  title: "charts/CurveChart",
  component: CurveChart,
  parameters: { layout: "padded" },
  args: {
    xScale: "log",
    formatX: (x: number) => `Level ${x}`,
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

// Three related series. The middle one is the mean of the other two
// (illustrative), because the sample data has only those two.
const [seriesA, seriesC] = pairedCurves.series;
const seriesB = {
  id: "middle",
  label: "Series B",
  points: seriesA.points.map((point, index) => ({
    x: point.x,
    y: (point.y + seriesC.points[index].y) / 2,
  })),
};

export const CrcStyledSeries: Story = {
  name: "CRC-styled series",
  args: {
    series: [seriesA, seriesB, seriesC],
    xTitle: pairedCurves.xTitle,
    yTitle: pairedCurves.yTitle,
    unit: "units",
    valueDecimals: 0,
    // Two colours; the middle series takes the colour between them.
    colorScheme: ["#EF834D", "#A72511"],
  },
};

export const ManySeries: Story = {
  args: {
    series: manyCurves.series,
    xTitle: manyCurves.xTitle,
    yTitle: manyCurves.yTitle,
    unit: "units",
  },
};

export const BaselineAndVariant: Story = {
  args: {
    series: baselineAndVariant.series,
    xTitle: baselineAndVariant.xTitle,
    yTitle: baselineAndVariant.yTitle,
    unit: "units",
  },
};

export const WithMarker: Story = {
  args: {
    ...BaselineAndVariant.args,
    markers: [{ x: 100, label: "Level 100" }],
  },
};

export const LargeValues: Story = {
  args: {
    series: baselineAndVariant.series.map((series) => ({
      ...series,
      points: series.points.map((point) => ({
        ...point,
        y: point.y * 14_000_000,
      })),
    })),
    xTitle: baselineAndVariant.xTitle,
    yTitle: "Large value (units)",
    unit: "units",
    valueDecimals: 0,
  },
};

export const LinearAxis: Story = {
  args: { ...CrcStyledSeries.args, xScale: "linear", formatX: undefined },
};

export const NoData: Story = {
  args: {
    series: [
      { id: "empty", label: "Series A", points: [] },
      ...baselineAndVariant.series,
    ],
    xTitle: baselineAndVariant.xTitle,
    yTitle: baselineAndVariant.yTitle,
    unit: "units",
  },
};

export const LightTooltip: Story = {
  args: { ...CrcStyledSeries.args, uiStyle: "light" },
};

export const TooltipAllSeries: Story = {
  args: { ...ManySeries.args, tooltipMode: "x" },
};

export const LegendRight: Story = {
  args: { ...BaselineAndVariant.args, legendPosition: "right" },
};

export const NoLegend: Story = {
  args: { ...BaselineAndVariant.args, legendPosition: "none" },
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

// A point with a null, undefined or NaN x or y is skipped, and the line joins its neighbours.
export const NullUndefinedNaNCoordinates: Story = {
  name: "Null, undefined and NaN coordinates",
  args: {
    ...BaselineAndVariant.args,
    series: baselineAndVariant.series.map((s, index) => ({
      ...s,
      points: [
        ...s.points.slice(0, 2),
        index === 0 ? { x: s.points[2].x, y: null } : { x: undefined, y: s.points[2].y },
        { x: s.points[3].x, y: NaN },
        ...s.points.slice(4),
      ],
    })),
  },
};
