import type { Meta, StoryObj } from "@storybook/react";

import { HistogramChart } from "../../src/charts";
import { common, series } from "./distribution-data";

const meta = {
  title: "charts/HistogramChart",
  component: HistogramChart,
  parameters: { layout: "padded" },
  args: { ...common, baseValues: series[0].values },
  decorators: [
    (Story) => (
      <div style={{ height: 420, padding: 16 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof HistogramChart>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// Hovering a bin lists every series' value in that bin, not just the hovered bar.
export const TooltipAllSeries: Story = {
  args: { tooltipMode: "category" },
};

export const FlushAxes: Story = {
  args: { edgePadding: 0, baselineGap: 0 },
};

export const Percent: Story = {
  args: { percent: true },
};

export const LightTooltip: Story = {
  args: { uiStyle: "light", tooltipMode: "category" },
};

// null, undefined and NaN are ignored, not read as zero: the curve matches the real values alone, and a series with nothing but missing values shows as No data.
export const NullUndefinedNaNValues: Story = {
  name: "Null, undefined and NaN values",
  args: {
    series: [
      { ...series[0], values: [null, ...series[0].values, undefined, NaN, null] },
      { ...series[1], values: [...series[1].values, NaN, undefined] },
      { id: "c", label: "Series C", values: [null, undefined, NaN] },
    ],
  },
};
