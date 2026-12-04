import type { Meta, StoryObj } from "@storybook/react";

import { IMPACT_CLIMATE_RISK_COLOURS, SpeedometerChart } from "../../src/charts";

// The props table would otherwise print the whole expanded entity type.
const entityDoc = {
  table: {
    type: {
      summary: "SpeedometerEntity",
      detail: [
        "{",
        '  label?: string;        // pill, e.g. "Focus"',
        "  description?: string;  // the entity's name",
        '  value: number | string | null;  // 0-100, or text such as "No Data"',
        "  tooltip?: ReactNode;   // shown over the needle",
        "  analysis?: { hrefs: { table?, distribution?, attribution? }; onSelect? };  // Velo's hover panel",
        "  popover?: ReactNode;   // your own hover panel; replaces analysis",
        "  needleHref?: string;   // makes the needle a link",
        "}",
      ].join("\n"),
    },
  },
};

const meta = {
  title: "charts/SpeedometerChart",
  component: SpeedometerChart,
  parameters: {
    layout: "padded",
    docs: {
      description: {
        component: [
          "The half-circle gauge of the Velo summary page: ten coloured segments, one needle or two (focus and benchmark), and the pill, name and score of each entity underneath.",
          "",
          "- **Entities.** `focus` (black needle) and optional `benchmark` (teal needle) are `{ label, description, value, tooltip?, analysis?, popover?, needleHref? }`. `value` is a percentage; text such as `\"No Data\"` is shown as it is, with no needle.",
          "- **Hover.** Hovering a needle shows its `tooltip`. Hovering an entity's name brings its needle forward, dims the other needle, outlines the pill in the needle's colour and fades the other entity's text.",
          "- **Optional parts.** Hover panels are off unless an entity has `analysis` (Velo's icons) or `popover` (your own content). The pill, name, score and middle text each have a `show…` prop.",
          "- **Size.** It fills the width of its parent and the height follows. Text and needle sizes follow the screen width, as on the Velo page.",
        ].join("\n"),
      },
    },
  },
  argTypes: { focus: entityDoc, benchmark: entityDoc },
  decorators: [
    // The chart fills the width of its parent; the height follows.
    (Story) => (
      <div style={{ width: 720, maxWidth: "100%", margin: "0 auto", padding: 16 }}>
        <Story />
      </div>
    ),
  ],
} satisfies Meta<typeof SpeedometerChart>;

export default meta;

type Story = StoryObj<typeof meta>;

const tooltip = (name: string, score: number) => (
  <div style={{ fontSize: 16 }}>
    {name}: <strong>{score}</strong>%
  </div>
);

// Velo's hover panel: the three analysis icons. The links are placeholders.
// Only the "WithAnalysisPopover" story uses it; the others leave the panel off.
const analysis = (name: string) => ({
  hrefs: {
    table: `#/${name}/table`,
    distribution: `#/${name}/distribution`,
    attribution: `#/${name}/attribution`,
  },
});

const focus = {
  label: "Focus",
  description: "Group A",
  value: 42,
  tooltip: tooltip("Risk score", 42),
};
const benchmark = {
  label: "Benchmark",
  description: "Group B",
  value: 67,
  tooltip: tooltip("Risk score", 67),
};

/**
 * Two needles. Hover a needle, or an entity's name, to bring that one forward: the
 * other needle dims, and (with the name) the pill is outlined and the other
 * entity's text fades. Hovering a needle shows its tooltip.
 */
export const WithBenchmark: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON" },
};

/** One needle. The middle text moves above the entity, in place of the pill. */
export const SingleNeedle: Story = {
  args: { focus: { ...focus, description: "Group A" }, middleLabel: "2050 HORIZON" },
};

/** A score under 1 reads "< 1%" and draws no needle. */
export const UnderOnePercent: Story = {
  args: { focus: { ...focus, value: 0.4 }, benchmark, middleLabel: "2050 HORIZON" },
};

/** Text values are shown as they are, with no needle, no hover styling and no hover panel. */
export const NoData: Story = {
  args: { focus: { ...focus, value: "No Data" }, benchmark: { ...benchmark, value: "No Assets" }, middleLabel: "2050 HORIZON" },
};

/** `segmentColors` takes any ten colours. `IMPACT_CLIMATE_RISK_COLOURS` is the pale to dark red ramp Velo uses for impact scores. */
export const ImpactColours: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON", segmentColors: IMPACT_CLIMATE_RISK_COLOURS },
};

/** Changing a value moves the needle; `animationMs={0}` jumps instead. */
export const NoAnimation: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON", animationMs: 0 },
};

/**
 * Everything under the gauge is optional: `showPill`, `showTitle`, `showValue`
 * and `showMiddleLabel`. Here: scores only.
 */
export const ScoresOnly: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON", showPill: false, showTitle: false, showMiddleLabel: false },
};

/** Names and scores, without the pills or the middle text. */
export const NamesAndScores: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON", showPill: false, showMiddleLabel: false },
};

/** All four switched off: only the gauge is drawn. */
export const GaugeOnly: Story = {
  args: { focus, benchmark, showPill: false, showTitle: false, showValue: false, showMiddleLabel: false },
};

/**
 * Velo's hover panel. Give an entity `analysis: { hrefs, onSelect? }` and hovering
 * (or clicking) its name opens the table, distribution and attribution icons, with a
 * caption that names the one under the cursor. Pass `onSelect` to navigate with your
 * router instead of following the link. `showPopover={false}` switches the panels off.
 * With a panel, the pill outline and the fade are skipped, so nothing shows from
 * underneath it; the needles still react.
 */
export const WithAnalysisPopover: Story = {
  args: {
    focus: { ...focus, analysis: analysis("a") },
    benchmark: { ...benchmark, analysis: analysis("b") },
    middleLabel: "2050 HORIZON",
  },
};

/** Your own content in the panel instead of Velo's icons: pass `popover` (it replaces `analysis`). */
export const CustomPopover: Story = {
  args: {
    focus: { ...focus, analysis: undefined, popover: <div style={{ fontSize: 12 }}>Any content</div> },
    benchmark,
    middleLabel: "2050 HORIZON",
  },
};
