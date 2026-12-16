import type { Meta, StoryObj } from "@storybook/react";

import { DensityAreaChart } from "../../src/charts";
import { common, series } from "./distribution-data";

const meta = {
  title: "charts/DensityAreaChart",
  component: DensityAreaChart,
  parameters: { layout: "padded" },
  args: common,
  decorators: [
    (Story) => (
      <div style={{ height: 420, padding: 16 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof DensityAreaChart>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

// The tooltip is off by default, so it is turned on here.
export const LightTooltip: Story = {
  args: { uiStyle: "light", showTooltip: true },
};

export const NoDataSeries: Story = {
  args: { series: [...series.slice(0, 2), { id: "c", label: "Series C", values: [] }] },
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
