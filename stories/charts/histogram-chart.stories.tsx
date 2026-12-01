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
