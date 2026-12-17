import { arc as d3Arc } from "d3-shape";
import { range as d3Range } from "d3-array";
import { rgb as d3Rgb } from "d3-color";
import { format as d3Format } from "d3-format";
import { interpolateHsl as d3InterpolateHsl } from "d3-interpolate";
import { scaleQuantize as d3ScaleQuantize } from "d3-scale";
import { CLIMATE_RISK_COLOURS, type NeedleFocus } from "./constants";
import type { NeedleTransition } from "./transitions";
import {
  calculateScale,
  calculateSegmentLabelCount,
  calculateSegmentStops,
  calculateTicks,
  deg2rad,
  sumArrayTill,
} from "./util";

export type CustomSegmentLabel = {
  text?: string;
  position?: "OUTSIDE" | "INSIDE";
  fontSize?: string;
  fontFamily?: string;
  color?: string;
};

export type NeedleHover = { needle: "needle" | "needle2"; x: number; y: number };

export type GaugeProps = {
  value: number;
  value2?: number;
  /** Draw the second (benchmark) needle. */
  useDualSpeedometer?: boolean;
  minValue?: number;
  maxValue?: number;
  /** Rebuild the whole gauge on every update, e.g. while its container is resizing. */
  forceRender?: boolean;
  width?: number;
  height?: number;
  paddingHorizontal?: number;
  paddingVertical?: number;
  /** Take width and height from the parent element. */
  fluidWidth?: boolean;
  /** Number of coloured segments. */
  segments?: number;
  maxSegmentLabels?: number;
  customSegmentStops?: number[];
  customSegmentLabels?: CustomSegmentLabel[];
  labelInset?: number;
  needleColor?: string;
  needleColor2?: string;
  startColor?: string;
  endColor?: string;
  segmentColors?: readonly string[];
  textColor?: string;
  customLabelColors?: readonly string[] | null;
  needleTransition?: NeedleTransition;
  /** Milliseconds. 0 turns the animation off. */
  needleTransitionDuration?: number;
  needleHeightRatio?: number;
  needleFocus?: NeedleFocus;
  needleHref?: string;
  needleHref2?: string;
  /** Accessible name of a needle that is a link (`needleHref`). */
  needleAriaLabel?: string;
  needleAriaLabel2?: string;
  /** Needle base width in px. */
  pointerWidth?: number;
  ringWidth?: number;
  /** d3-format specifier applied to tick values before `segmentValueFormatter`. */
  valueFormat?: string;
  segmentValueFormatter?: (value: string) => string | number;
  labelFontSize?: string;
  labelFontWeight?: string | number;
  labelLetterSpacing?: string;
  fontFamily?: string;
  svgAriaLabel?: string;
  /**
   * Called while the cursor is over a needle (with its viewport position and which
   * needle), and with `null` when it leaves.
   */
  onNeedleHover?: (hover: NeedleHover | null) => void;
};

export const defaultSegmentValueFormatter = (value: string) => value;

export const DEFAULT_PROPS = {
  value: 0,
  useDualSpeedometer: false,
  value2: 0,
  minValue: 0,
  maxValue: 1000,
  forceRender: false,
  paddingHorizontal: 0,
  paddingVertical: 0,
  fluidWidth: false,
  segments: 5,
  maxSegmentLabels: -1,
  customSegmentStops: [] as number[],
  customSegmentLabels: [] as CustomSegmentLabel[],
  labelInset: 10,
  needleColor: "steelblue",
  startColor: CLIMATE_RISK_COLOURS[0],
  endColor: CLIMATE_RISK_COLOURS[CLIMATE_RISK_COLOURS.length - 1],
  segmentColors: [] as string[],
  needleTransition: "easeQuadInOut" as NeedleTransition,
  needleTransitionDuration: 500,
  needleHeightRatio: 0.9,
  needleHref: "",
  needleHref2: "",
  textColor: "#666",
  valueFormat: "",
  segmentValueFormatter: defaultSegmentValueFormatter,
  labelFontSize: "14px",
  fontFamily: '"Noto Sans", sans-serif',
  svgAriaLabel: "Speedometer",
} satisfies Partial<GaugeProps>;

const DEFAULT_CONFIG = { ringInset: 20, pointerWidth: 10, minAngle: -90, maxAngle: 90 };

export type GaugeConfig = ReturnType<typeof getConfig>;

export const getConfig = ({
  props,
  parentWidth,
  parentHeight,
}: {
  props: GaugeProps;
  parentWidth: number;
  parentHeight: number;
}) => {
  const p = { ...DEFAULT_PROPS, ...stripUndefined(props) };
  const width = p.fluidWidth ? parentWidth : (p.width ?? 300);
  const segmentColors = p.segmentColors ?? [];

  return {
    ...DEFAULT_CONFIG,
    width,
    height: p.fluidWidth ? parentHeight : (p.height ?? 300),
    paddingHorizontal: p.paddingHorizontal,
    paddingVertical: p.paddingVertical,
    // The ring is a quarter of the width unless told otherwise.
    ringWidth: p.ringWidth || width / 4 || 60,
    minValue: p.minValue,
    maxValue: p.maxValue,
    needleColor: p.needleColor,
    needleColor2: p.needleColor2,
    needleHref: p.needleHref,
    needleHref2: p.needleHref2,
    needleAriaLabel: p.needleAriaLabel,
    needleAriaLabel2: p.needleAriaLabel2,
    majorTicks: p.segments,
    customSegmentStops: p.customSegmentStops,
    customSegmentLabels: p.customSegmentLabels,
    maxSegmentLabels: calculateSegmentLabelCount({
      maxSegmentLabelCount: p.maxSegmentLabels,
      segmentCount: p.segments,
    }),
    segmentColors,
    arcColorFn:
      segmentColors.length > 0
        ? d3ScaleQuantize<string>(segmentColors as string[])
        : d3InterpolateHsl(d3Rgb(p.startColor), d3Rgb(p.endColor)),
    needleTransition: p.needleTransition,
    needleTransitionDuration: p.needleTransitionDuration,
    needleHeightRatio: p.needleHeightRatio,
    pointerWidth: p.pointerWidth ?? DEFAULT_CONFIG.pointerWidth,
    needleFocus: p.needleFocus ?? null,
    textColor: p.textColor,
    customLabelColors: p.customLabelColors ?? null,
    labelFormat: d3Format(p.valueFormat),
    segmentValueFormatter: p.segmentValueFormatter,
    labelFontSize: p.labelFontSize,
    labelFontWeight: p.labelFontWeight,
    labelLetterSpacing: p.labelLetterSpacing,
    fontFamily: p.fontFamily,
    labelInset: p.labelInset,
    svgAriaLabel: p.svgAriaLabel,
  };
};

/** Props the parent passes as `undefined` mean "use the default", as with React's defaultProps. */
function stripUndefined<T extends object>(obj: T): Partial<T> {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
}

export const updateConfig = (config: GaugeConfig, params: Partial<GaugeConfig>): GaugeConfig => ({
  ...config,
  ...params,
});

// The scale, ticks, tick data and arc depend only on the config they were built
// from, so keep the last result of each.
function memoizeLast<T, R>(fn: (arg: T) => R): (arg: T) => R {
  let lastArg: T | undefined;
  let lastResult: R;
  let has = false;
  return (arg) => {
    if (has && arg === lastArg) return lastResult;
    has = true;
    lastArg = arg;
    lastResult = fn(arg);
    return lastResult;
  };
}

export const configureScale = memoizeLast((config: GaugeConfig) =>
  calculateScale({ min: config.minValue, max: config.maxValue }),
);

export const configureTicks = memoizeLast((config: GaugeConfig) => {
  const scale = configureScale(config);
  const ticks = calculateTicks(scale, {
    min: config.minValue,
    max: config.maxValue,
    segments: config.maxSegmentLabels,
  });
  return config.customSegmentStops.length > 0 && config.maxSegmentLabels !== 0
    ? config.customSegmentStops
    : ticks;
});

export const configureTickData = memoizeLast((config: GaugeConfig) =>
  calculateSegmentStops({
    tickData: d3Range(config.majorTicks).map(() => 1 / config.majorTicks),
    customSegmentStops: config.customSegmentStops,
    min: config.minValue,
    max: config.maxValue,
  }),
);

export const configureArc = memoizeLast((config: GaugeConfig) => {
  const tickData = configureTickData(config);
  const range = config.maxAngle - config.minAngle;
  const r = config.width / 2;
  return d3Arc<number>()
    .innerRadius(r - config.ringWidth - config.ringInset)
    .outerRadius(r - config.ringInset)
    .startAngle((_d, i) => deg2rad(config.minAngle + sumArrayTill(tickData, i) * range))
    .endAngle((_d, i) => deg2rad(config.minAngle + sumArrayTill(tickData, i + 1) * range));
});
