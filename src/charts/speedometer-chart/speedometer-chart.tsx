import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AnalysisPopover, type SpeedometerAnalysis } from "./analysis-popover";
import { type ChartTooltipStyle, renderChartTooltip } from "../shared";
import type { NeedleHover } from "./gauge/config";
import { Gauge } from "./gauge/gauge";
import { CLIMATE_RISK_COLOURS, NEEDLE_FOCUS, type NeedleFocus } from "./gauge/constants";
import { EntityInfo, MiddleContent, PANEL_SIZE, type TitleHover, infoPadding, panelScale, textScale } from "./speedometer-info";
import { type Breakpoint, BreakpointContext, breakpointForWidth, isAtLeastFor, ORDER } from "./use-breakpoint";

export type SpeedometerTooltip = {
  /** Heading. Default: the entity's `description`, else its `label`. */
  title?: string;
  /** Name of the figure, e.g. "Risk score". Default: the entity's `label`, else "Score". */
  label?: string;
  /** The figure, in percent. Default: the entity's `value`. */
  value?: number;
};

export type SpeedometerEntity = {
  /** Pill above the name, e.g. "Focus" or "Benchmark". With one needle, `middleLabel` takes its place when there is one. */
  label?: string;
  /** The entity's name, shown under the pill. */
  description?: string;
  /**
   * The score as a percentage, 0 to 100. Under 1 reads "< 1%" and still draws a
   * needle. Text ("No Data", "No Assets") is shown as it is, with no needle and
   * no hover panel. Missing (`null`) reads "No Data".
   */
  value: number | string | null | undefined;
  /**
   * The tooltip over this entity's needle: the entity's name, and its score next
   * to a swatch in the colour of the gauge segment it falls in. Set `title`, `label` or `value` to change
   * what it says, or `false` for no tooltip on this needle.
   */
  tooltip?: SpeedometerTooltip | false;
  /**
   * Velo's hover panel under the entity's name: icons that link to its table,
   * distribution and attribution views. Ignored when `popover` is set.
   */
  analysis?: SpeedometerAnalysis;
  /** Your own panel, opened under the entity's name on hover or click. Replaces `analysis`. */
  popover?: ReactNode;
  /** Makes the needle a link. The needle then shows no tooltip. */
  needleHref?: string;
};

export type SpeedometerChartProps = {
  /** The first entity, with the black needle. */
  focus: SpeedometerEntity;
  /** A second entity to compare with, with the teal needle. Leave out for a single needle. */
  benchmark?: SpeedometerEntity | null;
  /** Centre text between the two entities, e.g. "2050 HORIZON". With no benchmark it sits above the focus entity. */
  middleLabel?: ReactNode;
  /** The ten segment colours, from low to high. Default: the green to red risk ramp. */
  segmentColors?: readonly string[];
  /** Text of each tick label. Default "0%" to "100%". */
  segmentValueFormatter?: (value: string) => string | number;
  /** Colour of the focus needle. Default black. */
  focusNeedleColor?: string;
  /** Colour of the benchmark needle. Default teal. */
  benchmarkNeedleColor?: string;
  /** Show a tooltip over each needle. Default true. */
  showTooltip?: boolean;
  /** Tooltip theme, as on the map tooltip and the other charts. Default "dark". */
  uiStyle?: ChartTooltipStyle;
  /** Show the pill above each name ("Focus", "Benchmark"). Default true. With one needle the pill gives way to `middleLabel` when there is one. */
  showPill?: boolean;
  /** Show each entity's name (`description`). Default true. */
  showTitle?: boolean;
  /** Show each entity's score under the gauge. Default true. */
  showValue?: boolean;
  /** Show `middleLabel`. Default true. */
  showMiddleLabel?: boolean;
  /**
   * Open each entity's panel (`analysis` or `popover`) on hover or click. Default true. When false
   * the name and score stay as they are, and hovering a name still brings its
   * needle forward.
   */
  showPopover?: boolean;
  /** Needle sweep in milliseconds. 0 turns it off. Default 500. */
  animationMs?: number;
  /**
   * Also shrink the chart to fit the height of its container, not only the width. The container
   * needs a height of its own (a fixed or a `100%` height, in a parent that has one); in a parent
   * whose height follows its content there is nothing to fit. Default false.
   */
  fitHeight?: boolean;
  /** Tick label size. Default follows the chart's width, 10px to 20px. */
  tickFontSize?: string;
  /** Text alternative of the gauge for screen readers. Default: the name and score of each entity, e.g. "Speedometer. Focus Acme: 62%. Benchmark Peers: 48%." */
  ariaLabel?: string;
};

// A stable function, so the default does not look like a changed prop and redraw the gauge.
// The smallest the gauge gets when fitting a short container: the supported minimum, 300px (a 320px phone with 10px of padding each side).
const MIN_FIT_WIDTH = 300;
// The text row's height by size step, for the default row (pill, name, score and middle text).
// Only three sizes exist: xs, sm, and md and up.
const INFO_HEIGHT = { xs: 79, sm: 106, md: 112 } as const;
const infoGroup = (step: Breakpoint) => (step === "xs" ? "xs" : step === "sm" ? "sm" : "md");
// The row's height at a size step: the base height, larger where the text is.
const infoHeightAt = (step: Breakpoint) => INFO_HEIGHT[infoGroup(step)] * textScale(isAtLeastFor(step));
// Room kept below the hover panel, so its rounded corners are not cut by the container.
const PANEL_MARGIN = 16;
const percentLabel = (value: string) => `${value}%`;

const asNumber = (value: SpeedometerEntity["value"]): number | null => {
  const n = Number(value);
  return value !== null && value !== undefined && value !== "" && Number.isFinite(n) && n > 0 ? n : null;
};

const panelFor = (entity: SpeedometerEntity, showPopover: boolean): ReactNode => {
  if (!showPopover) return undefined;
  if (entity.popover) return entity.popover;
  return entity.analysis ? <AnalysisPopover {...entity.analysis} /> : undefined;
};

/** "< 1%" under one, "42%", or the text itself ("No Data"). */
export function formatValueText(value: SpeedometerEntity["value"]): string {
  if (value === null || value === undefined || value === "") return "No Data";
  const n = Number(value);
  if (Number.isNaN(n)) return String(value);
  return n < 1 ? "< 1%" : `${value}%`;
}

/** The default text alternative: each entity's pill and name, and its score. */
export function describeSpeedometer(focus: SpeedometerEntity, benchmark?: SpeedometerEntity | null): string {
  const say = (entity: SpeedometerEntity, fallback: string) =>
    `${[entity.label, entity.description].filter(Boolean).join(" ") || fallback}: ${formatValueText(entity.value)}.`;
  return ["Speedometer.", say(focus, "Score"), ...(benchmark ? [say(benchmark, "Benchmark")] : [])].join(" ");
}

const isTextValue = (value: SpeedometerEntity["value"]) =>
  value === null || value === undefined || value === "" || Number.isNaN(Number(value));

function useSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const read = () =>
      setSize((old) =>
        old.width === node.clientWidth && old.height === node.clientHeight
          ? old
          : { width: node.clientWidth, height: node.clientHeight },
      );
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, ...size };
}

/** Gauge, needle and tick sizes by the chart's width. */
function gaugeSettings(isAtLeast: (min: Breakpoint) => boolean) {
  if (isAtLeast("3xl")) return { fontSize: "20px", needleHeightRatio: 0.94, labelInset: 10 };
  if (isAtLeast("2xl")) return { fontSize: "18px", needleHeightRatio: 0.93, labelInset: 10 };
  if (isAtLeast("xl")) return { fontSize: "16px", needleHeightRatio: 0.92, labelInset: 10 };
  if (isAtLeast("lg")) return { fontSize: "14px", needleHeightRatio: 0.9, labelInset: 12 };
  if (isAtLeast("md")) return { fontSize: "14px", needleHeightRatio: 0.93, labelInset: 12 };
  if (isAtLeast("sm")) return { fontSize: "12px", needleHeightRatio: 0.92, labelInset: 12 };
  return { fontSize: "10px", needleHeightRatio: 0.81, labelInset: 15 };
}

/**
 * A half-circle gauge of ten coloured segments with one needle, or two to
 * compare an entity with a benchmark, and the score of each underneath. The
 * layout and text sizes follow the chart's own width, not the window's.
 * Fills the width of its container; the height follows.
 */
export function SpeedometerChart({
  focus,
  benchmark = null,
  middleLabel,
  segmentColors = CLIMATE_RISK_COLOURS,
  segmentValueFormatter = percentLabel,
  focusNeedleColor = "#000",
  benchmarkNeedleColor = "#00ABCD",
  showTooltip = true,
  uiStyle = "dark",
  showPopover = true,
  showPill = true,
  showTitle = true,
  showValue = true,
  showMiddleLabel = true,
  animationMs = 500,
  fitHeight = false,
  tickFontSize,
  ariaLabel,
}: SpeedometerChartProps) {
  const { ref, width, height } = useSize<HTMLDivElement>();
  const [infoUnit, setInfoUnit] = useState(0);
  const [titleHover, setTitleHover] = useState<TitleHover>(null);
  // One timer for both entities. Leaving an entity clears the focus after a short
  // delay, and entering either entity cancels it, so a delay started by the entity
  // you just left can never undo the focus of the one you moved to.
  const clearTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleTitleHover = useCallback((hover: TitleHover) => {
    if (clearTimer.current) clearTimeout(clearTimer.current);
    if (hover) setTitleHover(hover);
    else clearTimer.current = setTimeout(() => setTitleHover(null), 500);
  }, []);
  useEffect(() => () => void (clearTimer.current && clearTimeout(clearTimer.current)), []);

  const value = asNumber(focus.value);
  const value2 = benchmark ? asNumber(benchmark.value) : null;
  const needleFocus: NeedleFocus = titleHover
    ? titleHover === "focus"
      ? NEEDLE_FOCUS.needle
      : NEEDLE_FOCUS.needle2
    : null;

  const hasMiddle = showMiddleLabel && middleLabel !== undefined && middleLabel !== null;
  // With everything under the gauge hidden there is nothing to hover, so the row goes too.
  const showInfo = showPill || showTitle || showValue || hasMiddle;
  const infoRef = useRef<HTMLDivElement | null>(null);
  const infoProps = { showPill, showTitle, showValue };
  const focusPanel = panelFor(focus, showPopover);
  const benchmarkPanel = benchmark ? panelFor(benchmark, showPopover) : undefined;
  // An entity with a panel covers its own block while hovered, so the pill outline and the
  // fade would show from underneath it. The needle still reacts; the text styling is for
  // entities without a panel.
  const focusStyled = titleHover === "focus" && !(focusPanel && !isTextValue(focus.value));
  const benchmarkStyled =
    titleHover === "benchmark" && !(benchmarkPanel && benchmark && !isTextValue(benchmark.value));
  // Sizes. The gauge is as wide as the container, or, with `fitHeight`, as wide as lets it and
  // the text under it fit the container's height, but not below MIN_FIT_WIDTH. The text sizes
  // follow the width the gauge ends up with, so a gauge made smaller by a short container
  // gets smaller text too. The height of the text row depends on the size step, so the step
  // is the largest one the gauge's own width allows: the steps are tried from the largest down,
  // which gives one answer for any container and cannot flip back and forth.
  // Panels belong to the text row, so with no row there is nothing below the gauge to make room for.
  const panelsOn = showInfo && Boolean(focusPanel || benchmarkPanel);
  const sizing = (() => {
    const floor = Math.min(width, MIN_FIT_WIDTH);
    const fit = fitHeight && height > 0 && width > 0;
    for (let i = ORDER.indexOf(breakpointForWidth(width)); i >= 0; i--) {
      const step = ORDER[i];
      const atLeast = isAtLeastFor(step);
      const gapAt = !showInfo ? 0 : atLeast("sm") ? 6 : 12;
      const below = Math.max(
        showInfo ? infoUnit * infoHeightAt(step) : 0,
        panelsOn ? PANEL_SIZE.height * panelScale(atLeast) + PANEL_MARGIN : 0,
      );
      const w = fit ? Math.max(floor, Math.min(width, (height - gapAt - below) / 0.54)) : width;
      if (i === 0 || ORDER.indexOf(breakpointForWidth(w)) >= i) return { step, w, gap: gapAt, below };
    }
    return { step: "xs" as Breakpoint, w: width, gap: 12, below: 0 };
  })();
  const { step: breakpoint, w: gaugeWidth, gap, below: belowGauge } = sizing;
  const isAtLeast = isAtLeastFor(breakpoint);
  const settings = gaugeSettings(isAtLeast);
  const padding = infoPadding(gaugeWidth);
  const gaugeHeight = gaugeWidth / 2 + gaugeWidth / 25;
  // The text row's height in the units of INFO_HEIGHT, measured at the size step in use.
  useEffect(() => {
    const node = infoRef.current;
    if (!node) return setInfoUnit(0);
    const read = () => setInfoUnit(node.offsetHeight / infoHeightAt(breakpoint));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(node);
    return () => observer.disconnect();
  }, [showInfo, breakpoint]);

  // The needle reports hover; the tooltip is drawn straight into the chart's wrapper, the
  // same way as on the ridgeline chart. It goes through a ref, not state, so moving over a
  // needle does not re-render the gauge and restart its needle transitions.
  const latest = useRef({ focus, benchmark, showTooltip, uiStyle, segmentColors });
  latest.current = { focus, benchmark, showTooltip, uiStyle, segmentColors };
  const onNeedleHover = useCallback(
    (hover: NeedleHover | null) => {
      const host = ref.current;
      if (!host) return;
      const { focus, benchmark, showTooltip, uiStyle, segmentColors } = latest.current;
      const isBenchmark = hover?.needle === "needle2";
      const entity = isBenchmark ? benchmark : focus;
      const score = entity ? asNumber(entity.value) : null;
      let content = null;
      if (showTooltip && hover && entity && entity.tooltip !== false && score !== null) {
        const t = entity.tooltip ?? {};
        const rect = host.getBoundingClientRect();
        content = {
          title: t.title ?? entity.description ?? entity.label ?? "",
          anchor: { x: hover.x - rect.left, y: hover.y - rect.top },
          rows: [
            {
              label: t.label ?? entity.label ?? "Score",
              value: t.value ?? score,
              // Under 1 reads "< 1", as the score under the gauge does.
              text: t.value === undefined && score < 1 ? "< 1" : undefined,
              color: segmentColors[Math.min(segmentColors.length - 1, Math.floor((score / 100) * segmentColors.length))] ?? "#999",
              swatch: "square" as const,
            },
          ],
        };
      }
      renderChartTooltip({
        host,
        uiStyle,
        unit: "%",
        valueDecimals: 0,
        bounds: { width: host.clientWidth, height: host.clientHeight },
        content,
      });
    },
    [ref],
  );

  return (
    <BreakpointContext.Provider value={breakpoint}>
    <div
      ref={ref}
      data-speedometer-root=""
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        // a little more room under the arch on the narrowest sizes, away from the 0% and 100% labels
        gap,
        width: "100%",
        height: "100%",
        minHeight: fitHeight ? 0 : "fit-content",
        overflow: fitHeight ? "hidden" : undefined,
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {width > 0 && (
        <div
          // keeps the gauge as wide as its container
          style={{ display: "flex", justifyContent: "center", width: gaugeWidth, height: gaugeHeight }}
        >
          <Gauge
            width={gaugeWidth}
            height={gaugeHeight}
            value={value ?? Number.NaN}
            value2={value2 ?? Number.NaN}
            minValue={0}
            maxValue={100}
            segments={10}
            valueFormat="d"
            paddingVertical={0}
            segmentColors={segmentColors}
            segmentValueFormatter={segmentValueFormatter}
            needleColor={focusNeedleColor}
            needleColor2={benchmarkNeedleColor}
            needleHref={focus.needleHref}
            needleHref2={benchmark?.needleHref}
            needleHeightRatio={settings.needleHeightRatio}
            pointerWidth={gaugeWidth / 44}
            labelInset={settings.labelInset}
            labelFontSize={tickFontSize ?? settings.fontSize}
            labelFontWeight="normal"
            labelLetterSpacing="0.42px"
            textColor="#000"
            needleTransitionDuration={animationMs}
            needleFocus={needleFocus}
            svgAriaLabel={ariaLabel ?? describeSpeedometer(focus, benchmark)}
            needleAriaLabel={`${focus.label ?? "Focus"} needle: ${focus.description ?? formatValueText(focus.value)}`}
            needleAriaLabel2={`${benchmark?.label ?? "Benchmark"} needle: ${benchmark?.description ?? formatValueText(benchmark?.value)}`}
            // Both flags must be true together for the benchmark needle: when a benchmark is added,
            // `useDualSpeedometer` changes first and the value a render later, and only the flag's
            // change redraws the gauge, so it must not flip before there is a second value.
            useDualSpeedometer={Boolean(benchmark) && Boolean(value2)}
            onNeedleHover={onNeedleHover}
          />
        </div>
      )}

      {showInfo && (
      <div style={{ width: gaugeWidth, minHeight: fitHeight ? belowGauge : undefined }}>
      <div ref={infoRef} style={{ width: gaugeWidth, boxSizing: "border-box", padding: `0 ${padding}px` }}>
        <div style={{ display: "flex", width: "100%", minHeight: "fit-content", justifyContent: "space-between", alignItems: "stretch" }}>
          <EntityInfo
            width={benchmark ? gaugeWidth / 4 : gaugeWidth}
            label={focus.label ?? ""}
            description={focus.description ?? ""}
            valueText={formatValueText(focus.value)}
            isNoData={isTextValue(focus.value)}
            middleContent={benchmark || !hasMiddle ? undefined : middleLabel}
            needleColor={focusNeedleColor}
            {...infoProps}
            active={focusStyled}
            dimmed={benchmarkStyled}
            popover={focusPanel}
            setTitleHover={handleTitleHover}
            style={benchmark ? undefined : { flex: 1, minWidth: "100%" }}
          />
          {benchmark && hasMiddle && <MiddleContent>{middleLabel}</MiddleContent>}
          {benchmark && (
            <EntityInfo
              width={gaugeWidth / 4}
              label={benchmark.label ?? ""}
              description={benchmark.description ?? ""}
              valueText={formatValueText(benchmark.value)}
              isNoData={isTextValue(benchmark.value)}
              isBenchmark
              needleColor={benchmarkNeedleColor}
              {...infoProps}
              active={benchmarkStyled}
              dimmed={focusStyled}
              popover={benchmarkPanel}
              setTitleHover={handleTitleHover}
            />
          )}
        </div>
      </div>
      </div>
      )}
    </div>
    </BreakpointContext.Provider>
  );
}
