import { select as d3Select, type Selection } from "d3-selection";
import { arc as d3Arc, line as d3Line } from "d3-shape";
import "d3-transition";
import {
  configureArc,
  configureScale,
  configureTickData,
  configureTicks,
  type GaugeConfig,
} from "./config";
import { NEEDLE_FOCUS, NEEDLE_ID, type NeedleFocus } from "./constants";
import { getNeedleTransition } from "./transitions";
import { calculateNeedleHeight, centerTranslation, isValidNumber, sumArrayTill } from "./util";

// d3 selections are typed per element; the gauge only ever stores them, so loosen them here.
// biome-ignore lint/suspicious/noExplicitAny: see above
type Sel = Selection<any, any, any, any>;

export type GaugeRefs = {
  arcs: Sel;
  labels: Sel | undefined;
  pointer: Sel | null;
  pointerBase: Sel | null;
  pointer2: Sel | null;
  pointer2Base: Sel | null;
};

type Tooltip = { x: number; y: number };

const FOCUS_TRANSITION_MS = 200;
const FOCUSED_SHADOW_1 = "drop-shadow(2px 2px 12px rgba(0, 0, 0, 0.50))";
const FOCUSED_SHADOW_2 = "drop-shadow(2px 2px 12px rgba(0, 0, 0, 0.44))";

const segmentColour = (config: GaugeConfig, d: number, i: number) =>
  config.segmentColors[i] ? config.segmentColors[i] : String(config.arcColorFn(d * i));

/** Move the needles to their values, or, when a needle is hovered, only dim the other one. */
export function update({
  refs,
  newValue,
  newValue2,
  config,
  useDualSpeedometer,
  isNeedleFocused,
}: {
  refs: GaugeRefs;
  newValue: number;
  newValue2: number | undefined;
  config: GaugeConfig;
  useDualSpeedometer: boolean;
  isNeedleFocused: boolean;
}) {
  const { needleFocus } = config;
  const scale = configureScale(config);
  const range = config.maxAngle - config.minAngle;
  const ease = getNeedleTransition(config.needleTransition);
  const angleOf = (v: number | undefined) =>
    config.minAngle + (isValidNumber(v) ? scale(v) : 0) * range;

  if (isNeedleFocused) {
    const dim1 = !needleFocus || needleFocus === NEEDLE_FOCUS.needle ? 1 : 0.3;
    const shadow1 = needleFocus === NEEDLE_FOCUS.needle ? FOCUSED_SHADOW_1 : null;
    refs.pointer?.transition().duration(FOCUS_TRANSITION_MS).ease(ease).style("opacity", dim1).style("filter", shadow1 as string);
    refs.pointerBase?.transition().duration(FOCUS_TRANSITION_MS).ease(ease).style("opacity", dim1);

    if (useDualSpeedometer) {
      const dim2 = !needleFocus || needleFocus === NEEDLE_FOCUS.needle2 ? 1 : 0.5;
      const shadow2 = needleFocus === NEEDLE_FOCUS.needle2 ? FOCUSED_SHADOW_2 : null;
      refs.pointer2?.transition().duration(FOCUS_TRANSITION_MS).ease(ease).style("opacity", dim2).style("filter", shadow2 as string);
      refs.pointer2Base?.transition().duration(FOCUS_TRANSITION_MS).ease(ease).style("opacity", dim2);
    }
  } else {
    const duration = config.needleTransitionDuration;
    const angle = angleOf(newValue);
    const opacity = isValidNumber(newValue) ? 1 : 0;
    refs.pointer?.transition().duration(duration).ease(ease).attr("transform", `rotate(${angle})`).style("opacity", opacity);
    refs.pointerBase?.transition().duration(duration).ease(ease).attr("transform", `rotate(${angle + 90})`).style("opacity", opacity);

    if (useDualSpeedometer) {
      const opacity2 = isValidNumber(newValue2) ? 1 : 0;
      refs.pointer2?.transition().duration(duration).ease(ease).attr("transform", `rotate(${angleOf(newValue2)})`).style("opacity", opacity2);
      refs.pointer2Base?.transition().duration(duration).ease(ease).style("opacity", opacity2);
    }
  }

  refs.arcs.attr("fill", (d: number, i: number) => segmentColour(config, d, i));
  refs.labels?.style("fill", (_: unknown, i: number) => config.customLabelColors?.[i] || config.textColor);
}

export function render({
  container,
  config,
  useDualSpeedometer,
  value,
  value2,
  setTooltipPosition,
  setNeedleFocus,
}: {
  container: HTMLElement;
  config: GaugeConfig;
  useDualSpeedometer: boolean;
  value: number;
  value2: number | undefined;
  setTooltipPosition: (position: Tooltip) => void;
  setNeedleFocus: (focus: NeedleFocus) => void;
}): GaugeRefs {
  const r = config.width / 2;
  const centerTx = centerTranslation(r, config.paddingHorizontal, config.paddingVertical);
  const svg = renderSVG(container, config);

  const arcs = renderArcs(config, svg, centerTx);
  const labels = renderLabels(config, svg, centerTx, r);

  let pointer2: Sel | null = null;
  if (useDualSpeedometer && isValidNumber(value2)) {
    pointer2 = renderNeedle({
      ...config,
      needleColor: config.needleColor2 ?? config.needleColor,
      needleHref: config.needleHref2,
      tooltipId: `${config.tooltipIdPrefix}-${NEEDLE_ID.needle2}`,
      focus: NEEDLE_FOCUS.needle2,
      svg,
      r,
      centerTx,
      setTooltipPosition,
      setNeedleFocus,
    });
  }

  return {
    arcs,
    labels,
    pointer2Base:
      useDualSpeedometer && isValidNumber(value2)
        ? renderNeedle2Base({ ...config, svg, centerTx })
        : null,
    pointer2,
    pointer: isValidNumber(value)
      ? renderNeedle({
          ...config,
          tooltipId: `${config.tooltipIdPrefix}-${NEEDLE_ID.needle1}`,
          focus: NEEDLE_FOCUS.needle,
          svg,
          r,
          centerTx,
          setTooltipPosition,
          setNeedleFocus,
        })
      : null,
    pointerBase: isValidNumber(value) ? renderNeedleBase({ ...config, svg, centerTx }) : null,
  };
}

function renderSVG(container: HTMLElement, config: GaugeConfig): Sel {
  const width = config.width + 2 * config.paddingHorizontal;
  const height = config.height + 2 * config.paddingVertical;
  return d3Select(container)
    .append("svg:svg")
    .attr("class", "speedometer")
    .attr("width", width)
    .attr("height", height)
    .attr("role", "img")
    .attr("focusable", "false")
    .attr("aria-label", config.svgAriaLabel)
    .attr("viewBox", `0 0 ${width} ${height}`);
}

function renderArcs(config: GaugeConfig, svg: Sel, centerTx: string): Sel {
  const tickData = configureTickData(config);
  const arc = configureArc(config);
  return svg
    .append("g")
    .attr("class", "arc")
    .attr("transform", centerTx)
    .selectAll("path")
    .data(tickData)
    .enter()
    .append("path")
    .attr("class", "speedo-segment")
    .attr("stroke", "#fff")
    .attr("fill", (d: number, i: number) => segmentColour(config, d, i))
    .attr("d", arc as never);
}

function renderLabels(config: GaugeConfig, svg: Sel, centerTx: string, r: number): Sel | undefined {
  const ticks = configureTicks(config);
  const tickData = configureTickData(config);
  const scale = configureScale(config);
  const range = config.maxAngle - config.minAngle;
  const { customSegmentLabels, customSegmentStops, minAngle, labelInset, labelFormat } = config;

  if (customSegmentLabels.length > 0) {
    if (customSegmentLabels.length !== tickData.length) {
      throw new Error(`Custom Segment Labels should be an array with length of ${tickData.length}`);
    }
    renderCustomSegmentLabels(config, svg, centerTx, r, ticks, tickData, (d: number) => scale(d), range);
    return undefined;
  }

  return svg
    .append("g")
    .attr("class", "label")
    .attr("transform", centerTx)
    .selectAll("text")
    .data(ticks)
    .enter()
    .append("text")
    .attr("transform", (d: number, i: number) => {
      const ratio = customSegmentStops.length === 0 ? scale(d) : sumArrayTill(tickData, i);
      return `rotate(${minAngle + ratio * range}) translate(0, ${labelInset - r})`;
    })
    // d3-format first, then the custom formatter
    .text((value: number) => String(config.segmentValueFormatter(labelFormat(value))))
    .attr("class", "segment-value")
    .style("text-anchor", "middle")
    .style("font-size", config.labelFontSize)
    .style("font-weight", String(config.labelFontWeight ?? "normal"))
    .style("letter-spacing", config.labelLetterSpacing ?? "normal")
    .style("fill", (_: unknown, i: number) => config.customLabelColors?.[i] || config.textColor)
    .style("font-family", config.fontFamily);
}

function renderCustomSegmentLabels(
  config: GaugeConfig,
  svg: Sel,
  centerTx: string,
  r: number,
  ticks: readonly number[],
  tickData: number[],
  scale: (d: number) => number,
  range: number,
) {
  const { customSegmentStops, customSegmentLabels } = config;
  const angleAt = (d: number, i: number) =>
    config.minAngle + (customSegmentStops.length === 0 ? scale(d) : sumArrayTill(tickData, i)) * range;
  // each label sits at the middle of its segment
  const angles = customSegmentLabels.map((_, i) => (angleAt(ticks[i + 1], i + 1) + angleAt(ticks[i], i)) / 2);

  const innerRadius = r - config.ringWidth - config.ringInset;
  const outerRadius = r - config.ringInset;
  const position = outerRadius - (outerRadius - innerRadius) / 2;

  svg
    .append("g")
    .attr("class", "label")
    .attr("transform", centerTx)
    .selectAll("text")
    .data(customSegmentLabels)
    .enter()
    .append("text")
    .attr("transform", (d, i: number) =>
      d.position === "OUTSIDE"
        ? `rotate(${angles[i]}) translate(0, ${config.labelInset - r})`
        : `rotate(${angles[i]}) translate(0, ${config.labelInset / 2 - position})`,
    )
    .text((d) => d.text || "")
    .attr("class", "segment-value")
    .style("text-anchor", "middle")
    .style("font-family", (d) => d.fontFamily || config.fontFamily)
    .style("font-size", (d) => d.fontSize || config.labelFontSize)
    .style("font-weight", "bold")
    .style("fill", (d) => d.color || config.textColor);
}

function renderNeedle({
  needleHeightRatio,
  pointerWidth,
  needleColor,
  needleHref,
  minAngle,
  tooltipId,
  focus,
  svg,
  r,
  centerTx,
  setTooltipPosition,
  setNeedleFocus,
}: GaugeConfig & {
  tooltipId: string;
  focus: NeedleFocus;
  svg: Sel;
  r: number;
  centerTx: string;
  setTooltipPosition: (position: Tooltip) => void;
  setNeedleFocus: (focus: NeedleFocus) => void;
}): Sel {
  const needleLength = calculateNeedleHeight({ heightRatio: needleHeightRatio, radius: r });
  const triangle: [number, number][] = [
    [pointerWidth / 2, 0],
    [0, -needleLength],
    [-(pointerWidth / 2), 0],
  ];
  const d = d3Line()(triangle);

  const pg = svg
    .append("g")
    .attr("class", "pointer")
    .attr("data-tooltip-id", tooltipId)
    .attr("transform", centerTx)
    .style("fill", needleColor)
    .style("cursor", "pointer");

  if (needleHref) {
    return pg
      .append("a")
      .attr("href", needleHref)
      .append("path")
      .attr("d", d)
      .attr("transform", `rotate(${minAngle})`)
      .style("fill", needleColor);
  }

  return pg
    .append("path")
    .attr("d", d)
    .attr("transform", `rotate(${minAngle})`)
    .style("fill", needleColor)
    .on("mousemove", (event: MouseEvent) => {
      // viewport coordinates: the tooltip is positioned `fixed`
      setTooltipPosition({ x: event.clientX + 12, y: event.clientY + 12 });
      setNeedleFocus(focus);
    })
    .on("mouseleave", () => {
      setTooltipPosition({ x: -1000, y: -1000 });
      setNeedleFocus(null);
    });
}

const renderNeedleBase = ({
  pointerWidth,
  svg,
  needleColor,
  centerTx,
}: GaugeConfig & { svg: Sel; centerTx: string }): Sel => {
  // -0.2 closes a hairline gap between the half circle and the needle; the stroke covers the rest.
  const semicircle = d3Arc()
    .innerRadius(0)
    .outerRadius(pointerWidth / 2 - 0.2)
    .startAngle(0)
    .endAngle(Math.PI)({} as never);

  return svg
    .append("g")
    .attr("class", "pointerBase")
    .attr("transform", centerTx)
    .style("fill", needleColor)
    .append("path")
    .attr("d", semicircle)
    .style("fill", needleColor)
    .style("stroke", needleColor)
    .style("stroke-width", 0.2);
};

const renderNeedle2Base = ({
  pointerWidth,
  svg,
  needleColor2,
  needleColor,
  centerTx,
}: GaugeConfig & { svg: Sel; centerTx: string }): Sel => {
  const colour = needleColor2 ?? needleColor;
  return svg
    .append("g")
    .attr("class", "pointer2Base")
    .attr("transform", centerTx)
    .style("fill", colour)
    .append("circle")
    .attr("cx", 0)
    .attr("cy", 0)
    .attr("r", pointerWidth / 1.3)
    .style("fill", colour);
};
