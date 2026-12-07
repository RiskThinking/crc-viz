import type { Meta, StoryObj } from "@storybook/react";
import { useEffect, useRef, useState, type ComponentProps } from "react";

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
        "  tooltip?: { title?, label?, value? } | false;  // over the needle; false for none",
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
          "- **Hover.** Hovering a needle shows a tooltip in the same style as the other charts: the entity's name, and its score next to a swatch in the colour of the gauge segment it falls in. Hovering an entity's name brings its needle forward, dims the other needle, outlines the pill in the needle's colour and fades the other entity's text.",
          "- **Optional parts.** Hover panels are off unless an entity has `analysis` (Velo's icons) or `popover` (your own content). The pill, name, score and middle text each have a `show…` prop.",
          "- **Size.** It fills the width of its parent and the height follows. Text and needle sizes follow the chart's own width, not the window's.",
        ].join("\n"),
      },
    },
  },
  argTypes: { focus: entityDoc, benchmark: entityDoc },
  decorators: [
    // The chart fills the width of its parent; the height follows.
    // A story can set `parameters.fullWidth` to lay itself out, without this 720px column.
    (Story, context) =>
      context.parameters.fullWidth ? (
        <Story />
      ) : (
        <div style={{ width: 720, maxWidth: "100%", margin: "0 auto", padding: 16 }}>
          <Story />
        </div>
      ),
  ],
} satisfies Meta<typeof SpeedometerChart>;

export default meta;

type Story = StoryObj<typeof meta>;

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
  tooltip: { label: "Risk score" },
};
const benchmark = {
  label: "Benchmark",
  description: "Group B",
  value: 67,
  tooltip: { label: "Risk score" },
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

/** A score under 1 reads "< 1%" and still draws a needle, as in Velo. */
export const UnderOnePercent: Story = {
  args: { focus: { ...focus, value: 0.4 }, benchmark, middleLabel: "2050 HORIZON" },
};

/** Text values are shown as they are, with no needle, no hover styling and no hover panel. */
export const NoData: Story = {
  args: { focus: { ...focus, value: "No Data" }, benchmark: { ...benchmark, value: "No Assets" }, middleLabel: "2050 HORIZON" },
};

const VALUE_STEPS: { focus: number | string | null; benchmark: number | string | null }[] = [
  { focus: 42, benchmark: 67 },
  { focus: "No Data", benchmark: "No Data" },
  { focus: 0.4, benchmark: 0.4 },
  { focus: null, benchmark: null },
  { focus: 78, benchmark: 15 },
];

/**
 * Switching between scores and values with no needle ("No Data", missing, and so on): a needle
 * appears when its value becomes a score and goes away when it stops being one. Each button
 * is a pair of values, focus then benchmark.
 */
export const DataSwitch: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON" },
  render: (args) => {
    const [step, setStep] = useState(0);
    const current = VALUE_STEPS[step];
    const button = (active: boolean) => ({
      padding: "4px 10px",
      border: "1px solid #9ca3af",
      borderRadius: 4,
      background: active ? "#2563eb" : "#fff",
      color: active ? "#fff" : "#111",
      cursor: "pointer" as const,
    });
    return (
      <div>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            marginBottom: 12,
            fontFamily: "'Noto Sans', sans-serif",
            fontSize: 13,
          }}
        >
          {VALUE_STEPS.map((s, i) => (
            <button key={i} type="button" style={button(i === step)} onClick={() => setStep(i)}>
              {`${s.focus ?? "null"} / ${s.benchmark ?? "null"}`}
            </button>
          ))}
        </div>
        <SpeedometerChart
          {...args}
          focus={{ ...focus, value: current.focus }}
          benchmark={{ ...benchmark, value: current.benchmark }}
        />
      </div>
    );
  },
};

/** `segmentColors` takes any ten colours, low to high. The default is the green to red risk ramp, `CLIMATE_RISK_COLOURS`; this one is the pale to dark red ramp, `IMPACT_CLIMATE_RISK_COLOURS`. */
export const CustomColours: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON", segmentColors: IMPACT_CLIMATE_RISK_COLOURS },
};

/** Changing a value moves the needle; `animationMs={0}` jumps instead. */
export const NoAnimation: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON", animationMs: 0 },
};

/**
 * The needle tooltip is the chart tooltip: the entity's name, and its score next to a swatch in
 * the colour of the gauge segment it falls in. `uiStyle="light"` gives the light theme (default "dark"), as on the map tooltip.
 */
export const LightTooltip: Story = {
  args: { focus, benchmark, middleLabel: "2050 HORIZON", uiStyle: "light" },
};

/**
 * What the tooltip says can be changed per entity: `title`, `label` and `value`.
 * Here the figure is a different metric from the gauge's score. `tooltip: false` turns
 * a needle's tooltip off, and `showTooltip={false}` turns them all off.
 */
export const CustomTooltip: Story = {
  args: {
    focus: { ...focus, tooltip: { title: "Group A, 2050", label: "Other score", value: 31 } },
    benchmark: { ...benchmark, tooltip: false },
    middleLabel: "2050 HORIZON",
  },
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

// The smallest container the chart is made for, in px, both ways.
const MIN_SIZE = 300;

// The resizable box the Responsive stories share: sliders, a size readout and a draggable corner.
// `minSize` lowers the smallest width and height of the box, to see the chart below its supported size.
function ResponsiveBox({
  minSize = MIN_SIZE,
  ...args
}: ComponentProps<typeof SpeedometerChart> & { minSize?: number }) {
    const [size, setSize] = useState({ width: 300, height: 310 });
    const box = useRef<HTMLDivElement | null>(null);
    // Dragging the corner of the box moves the sliders and the readout with it.
    useEffect(() => {
      const node = box.current;
      if (!node) return;
      const observer = new ResizeObserver(() => {
        const width = node.offsetWidth;
        const height = node.offsetHeight;
        setSize((old) => (old.width === width && old.height === height ? old : { width, height }));
      });
      observer.observe(node);
      return () => observer.disconnect();
    }, []);
    const slider = (label: string, key: "width" | "height", min: number, max: number) => (
      <label style={{ display: "flex", alignItems: "center", gap: 8 }}>
        {label}
        <input
          type="range"
          min={min}
          max={max}
          value={size[key]}
          onChange={(e) => setSize({ ...size, [key]: Number(e.target.value) })}
        />
        <span style={{ width: 52 }}>{size[key]}px</span>
      </label>
    );
    return (
      <div style={{ padding: 16, fontFamily: "'Noto Sans', sans-serif", fontSize: 13 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 24, marginBottom: 12 }}>
          {slider("Width", "width", minSize, 1400)}
          {slider("Height", "height", minSize, 900)}
          <strong style={{ fontVariantNumeric: "tabular-nums" }}>
            {size.width} × {size.height} px
          </strong>
        </div>
        <div
          ref={box}
          style={{
            width: size.width,
            height: size.height,
            minWidth: minSize,
            minHeight: minSize,
            maxWidth: "100%",
            overflow: "auto",
            resize: "both",
            border: "1px dashed #9ca3af",
            boxSizing: "border-box",
          }}
        >
          <SpeedometerChart {...args} />
        </div>
      </div>
    );
}

/**
 * Only the gauge: no pill, name, score, middle text or hover panels. The box can be any size,
 * down to 100 × 100, below the 300 × 300 the chart is made for, to see how the gauge behaves.
 */
export const ResponsiveGaugeOnly: Story = {
  parameters: { fullWidth: true },
  args: {
    focus,
    benchmark,
    showPill: false,
    showTitle: false,
    showValue: false,
    showMiddleLabel: false,
    fitHeight: true,
  },
  render: (args) => <ResponsiveBox {...args} minSize={100} />,
};

/**
 * The chart fills the width of its container and its height follows the width. With `fitHeight`
 * (on here) the gauge also shrinks to fit a container that is shorter than that, and the text under
 * it and the hover panels take the size that suits the smaller gauge.
 * Turn it off in the controls to see the gauge keep its width and clip. Change the width and height
 * with the sliders, or drag the corner of the box (down to 300 × 300, the smallest size the chart is made for); the sliders and the size readout follow the box. The text sizes follow the width of the box,
 * not the window.
 */
export const Responsive: Story = {
  parameters: { fullWidth: true },
  args: {
    focus: { ...focus, analysis: analysis("a") },
    benchmark: { ...benchmark, analysis: analysis("b") },
    middleLabel: "2050 HORIZON",
    fitHeight: true,
  },
  render: (args) => <ResponsiveBox {...args} />,
};
