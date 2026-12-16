import type { Meta, StoryObj } from "@storybook/react";

import { DonutChart } from "../../src/charts";
import { ResizableBox } from "./resizable-box";

const meta = {
  title: "charts/DonutChart",
  component: DonutChart,
  parameters: { layout: "padded" },
  decorators: [
    // Centres the chart in the canvas. A story sets `parameters.chartBox` to size
    // the box (default 420 x 560), or to null when it brings its own ResizableBox.
    (Story, { parameters }) => {
      const box = parameters.chartBox as { width: number; height: number } | null | undefined;
      return (
        <div
          style={{
            display: "flex",
            justifyContent: box === null ? "flex-start" : "center",
            padding: 16,
          }}
        >
          {box === null ? (
            <Story />
          ) : (
            <div style={{ width: box?.width ?? 420, height: box?.height ?? 560 }}>
              <Story />
            </div>
          )}
        </div>
      );
    },
  ],
} satisfies Meta<typeof DonutChart>;

export default meta;

type Story = StoryObj<typeof meta>;

// Illustrative shares by category. The last three slices are under 2% of the
// total, so they are merged into a gray "Others" slice.
const slices = [
  { id: "a", label: "Category A", value: 76, color: "#4a18dc" },
  { id: "b", label: "Category B", value: 9, color: "#6fa8bf" },
  { id: "c", label: "Category C", value: 5, color: "#8ddaf4" },
  { id: "d", label: "Category D", value: 5, color: "#e8925c" },
  { id: "e", label: "Category E", value: 3, color: "#443a30" },
  { id: "f", label: "Category F", value: 1.2, color: "#2a1590" },
  { id: "g", label: "Category G", value: 0.5, color: "#b84a24" },
  { id: "h", label: "Category H", value: 0.3, color: "#6b4a8a" },
];

// The default: the three slices under 2% (F, G, H) are merged into
// one gray "Others" slice, on the ring and in the legend.
export const FocusWithOthers: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:" },
};

export const Benchmark: Story = {
  args: { slices, title: "Group B", titleValue: "4%", label: "BENCHMARK:" },
};

export const WithoutLabel: Story = {
  args: { slices, title: "Group A", titleValue: "6%" },
};

// No score to show: the centre shows just the name, and on hover the name
// without a colon.
export const WithoutScore: Story = {
  args: { slices, title: "Group A", label: "FOCUS:" },
};

export const WithoutLabelOrScore: Story = {
  args: { slices, title: "Group A" },
};

// Nothing in the centre until you hover: no pill, name or score.
export const WithoutLabelTitleOrScore: Story = {
  args: { slices },
};

// The same data with minSharePercent 0: every slice is drawn and listed, however thin.
export const FocusWithoutOthers: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:", minSharePercent: 0 },
};

export const LegendRight: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:", legendPosition: "right" },
  parameters: { chartBox: { width: 640, height: 400 } },
};

export const LegendTop: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:", legendPosition: "top" },
};

export const NoLegend: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:", legendPosition: "none" },
};

export const Animated: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:", animate: true },
};

// Smaller centre text and legend, with a smaller swatch to match. Hover a slice
// to see the hovered-view sizes too. Sizes you set stay fixed as the chart resizes.
export const CustomFontSizes: Story = {
  args: {
    slices,
    title: "Group A",
    titleValue: "6%",
    label: "FOCUS:",
    fontSizes: {
      label: 11,
      title: 12,
      titleValue: 32,
      hoverValue: 32,
      hoverCaption: 12,
      hoverName: 12,
      hoverTitle: 12,
      hoverTitleValue: 20,
      legend: 12,
    },
    legendSwatchSize: 10,
  },
};

// More rounded slice corners than the default 3px. Use 0 for square corners.
export const CustomCornerRadius: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:", cornerRadius: 8 },
};

// A wider white gap between slices than the default 2px. Use 1 for hairline gaps.
export const CustomSliceGap: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:", sliceGap: 4 },
};

// A title too long even for two lines ends in "…", in both views.
export const VeryLongTitle: Story = {
  args: {
    slices,
    title:
      "A very long group name that is far too long to fit in the centre of the chart (with an equally long parenthetical note after it)",
    titleValue: "6%",
    label: "FOCUS:",
  },
};

export const Clickable: Story = {
  args: {
    slices,
    title: "Group A",
    titleValue: "6%",
    label: "FOCUS:",
    onSliceClick: (slice) => alert(`Clicked ${slice.label}`),
  },
};

// Drag the bottom-right corner to resize: the ring, centre text and legend
// follow the container.
export const Responsive: Story = {
  args: { slices, title: "Group A", titleValue: "6%", label: "FOCUS:" },
  parameters: { chartBox: null },
  decorators: [
    (Story) => (
      <ResizableBox width={420} height={560} minWidth={200} minHeight={280} centered>
        <Story />
      </ResizableBox>
    ),
  ],
};

// Drag the bottom-right corner to resize: with the legend on the right, the ring
// shrinks to the height or width left over and the legend stays beside it. The
// long title shows how the centre text copes with a title that doesn't fit.
export const ResponsiveLegendRightLongTitle: Story = {
  args: {
    slices,
    title: "A very long group name that does not fit in the centre of the chart",
    titleValue: "6%",
    label: "FOCUS:",
    legendPosition: "right",
  },
  parameters: { chartBox: null },
  decorators: [
    (Story) => (
      <ResizableBox width={640} height={400} minWidth={260} minHeight={200} centered>
        <Story />
      </ResizableBox>
    ),
  ],
};

// A slice with a null, undefined or NaN value is left out, not counted as zero or allowed to blank the ring.
export const NullUndefinedNaNValues: Story = {
  name: "Null, undefined and NaN values",
  args: {
    ...FocusWithOthers.args,
    slices: [
      slices[0],
      { ...slices[1], value: null },
      slices[2],
      { ...slices[3], value: undefined },
      { ...slices[4], value: NaN },
    ],
  },
};

// With no real value left, the ring is grey and the centre reads "No data".
export const NoData: Story = {
  args: {
    ...FocusWithOthers.args,
    titleValue: "6%",
    slices: slices.map((s) => ({ ...s, value: null })),
  },
};
