import { type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import { AnalysisPopover, type SpeedometerAnalysis } from "./analysis-popover";
import { type ChartTooltipStyle, renderChartTooltip } from "../shared";
import type { NeedleHover } from "./gauge/config";
import { Gauge } from "./gauge/gauge";
import { CLIMATE_RISK_COLOURS, NEEDLE_FOCUS, type NeedleFocus } from "./gauge/constants";
import { EntityInfo, MiddleContent, type TitleHover, infoPadding } from "./speedometer-info";
import { useBreakpoint } from "./use-breakpoint";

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
  /** Tick label size. Default follows the screen width, 10px to 20px. */
  tickFontSize?: string;
  /** Aria label of the gauge. Default "Speedometer". */
  ariaLabel?: string;
};

// A stable function, so the default does not look like a changed prop and redraw the gauge.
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

const isTextValue = (value: SpeedometerEntity["value"]) =>
  value === null || value === undefined || value === "" || Number.isNaN(Number(value));

function useWidth<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(0);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    setWidth(node.clientWidth);
    const observer = new ResizeObserver(() => setWidth(node.clientWidth));
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return { ref, width };
}

/** Gauge, needle and tick sizes by screen width. */
function useGaugeSettings() {
  const { isAtLeast } = useBreakpoint();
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
 * layout and text sizes follow the screen width, like the Velo summary page.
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
  tickFontSize,
  ariaLabel = "Speedometer",
}: SpeedometerChartProps) {
  const { ref, width } = useWidth<HTMLDivElement>();
  const { isAtLeast } = useBreakpoint();
  const settings = useGaugeSettings();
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
  const infoProps = { showPill, showTitle, showValue };
  const focusPanel = panelFor(focus, showPopover);
  const benchmarkPanel = benchmark ? panelFor(benchmark, showPopover) : undefined;
  // An entity with a panel covers its own block while hovered, so the pill outline and the
  // fade would show from underneath it. The needle still reacts; the text styling is for
  // entities without a panel.
  const focusStyled = titleHover === "focus" && !(focusPanel && !isTextValue(focus.value));
  const benchmarkStyled =
    titleHover === "benchmark" && !(benchmarkPanel && benchmark && !isTextValue(benchmark.value));
  const padding = infoPadding(width, isAtLeast);
  const gaugeHeight = width / 2 + width / 25;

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
    <div
      ref={ref}
      style={{
        position: "relative",
        display: "flex",
        flexDirection: "column",
        gap: 6,
        width: "100%",
        maxWidth: isAtLeast("3xl") ? "40vw" : undefined,
        height: "100%",
        minHeight: "fit-content",
        alignItems: "center",
        justifyContent: "center",
      }}
    >
      {width > 0 && (
        <div
          // keeps the gauge as wide as its container
          style={{ display: "flex", justifyContent: "center", width, height: gaugeHeight, maxWidth: isAtLeast("3xl") ? "40vw" : undefined }}
        >
          <Gauge
            width={width}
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
            pointerWidth={width / 44}
            labelInset={settings.labelInset}
            labelFontSize={tickFontSize ?? settings.fontSize}
            labelFontWeight="normal"
            labelLetterSpacing="0.42px"
            textColor="#000"
            needleTransitionDuration={animationMs}
            needleFocus={needleFocus}
            svgAriaLabel={ariaLabel}
            // Both flags must be true together for the benchmark needle: when a benchmark is added,
            // `useDualSpeedometer` changes first and the value a render later, and only the flag's
            // change redraws the gauge, so it must not flip before there is a second value.
            useDualSpeedometer={Boolean(benchmark) && Boolean(value2)}
            onNeedleHover={onNeedleHover}
          />
        </div>
      )}

      {showInfo && (
      <div style={{ width: "100%", boxSizing: "border-box", padding: `0 ${padding}px` }}>
        <div style={{ display: "flex", width: "100%", minHeight: "fit-content", justifyContent: "space-between", alignItems: "stretch" }}>
          <EntityInfo
            width={benchmark ? width / 4 : width}
            label={focus.label ?? ""}
            description={focus.description ?? ""}
            valueText={formatValueText(focus.value)}
            isNoData={isTextValue(focus.value)}
            middleContent={benchmark || !hasMiddle ? undefined : middleLabel}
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
              width={width / 4}
              label={benchmark.label ?? ""}
              description={benchmark.description ?? ""}
              valueText={formatValueText(benchmark.value)}
              isNoData={isTextValue(benchmark.value)}
              isBenchmark
              {...infoProps}
              active={benchmarkStyled}
              dimmed={focusStyled}
              popover={benchmarkPanel}
              setTitleHover={handleTitleHover}
            />
          )}
        </div>
      </div>
      )}
    </div>
  );
}
