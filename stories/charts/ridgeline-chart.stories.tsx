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
