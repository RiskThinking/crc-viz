import type { Meta, StoryObj } from "@storybook/react";

import { RidgelineChart } from "../../src/charts";
import { common, ridgeSeries } from "./distribution-data";

const meta = {
  title: "charts/RidgelineChart",
  component: RidgelineChart,
  parameters: { layout: "padded" },
  args: { ...common, series: ridgeSeries },
  decorators: [
    (Story) => (
      <div style={{ height: 420, padding: 16 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof RidgelineChart>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Default: Story = {};

export const NoTooltip: Story = {
  args: { showTooltip: false, overlap: 0.3 },
};

export const LightTooltip: Story = {
  args: { uiStyle: "light" },
};

// null, undefined and NaN are ignored, not read as zero: the curve matches the real values alone, and a series with nothing but missing values shows as No data.
export const NullUndefinedNaNValues: Story = {
  name: "Null, undefined and NaN values",
  args: {
    series: [
      { ...ridgeSeries[0], values: [null, ...ridgeSeries[0].values, undefined, NaN] },
      { ...ridgeSeries[1], values: [...ridgeSeries[1].values, NaN, null] },
      { id: "c", label: "Series C", values: [null, undefined, NaN] },
    ],
  },
};
