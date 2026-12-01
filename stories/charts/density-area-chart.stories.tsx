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
