import type React from "react";
import type { PropsWithChildren } from "react";
import { MapOverlayTooltip } from "./map-overlay-tooltip";
import RadioCheckboxGroup from "./small-radio-checkbox-group";
import { MAP_OVERLAY_TOOLTIP_ID, mapOverlayPanelClass } from "./overlay";

/**
 * Sequential gradient layout by viewport: same px per tick interval;
 * bar `width` = `intervals` × `intervalWidth`.
 * - ≤lg: 3 intervals (stacked size+colour legends)
 * - ≤xl: 4 intervals
 * - 2xl+: 5 intervals
 */
const LEGEND_SEQUENTIAL = {
  intervalWidth: 49,
  above2xl: { intervals: 5, width: 49 * 5 },
  below2xl: { intervals: 4, width: 49 * 4 },
  belowLg: { intervals: 3, width: 49 * 3 },
} as const;
const LEGEND_SYMBOL_HEIGHT = 12;
const LEGEND_X_PADDING = 20;
const LEGEND_Y_PADDING = 12;
const LEGEND_SYMBOL_WIDTH = 24;
const LEGEND_SYMBOL_GAP = 2;

export type LegendScale = "quantile" | "sequential" | "linear";
export type LegendStyle = "light" | "dark";

type LegendScopeOption = {
  value: string;
  label: string;
  disabled?: boolean;
  /** Shown on hover when the option is disabled. */
  title?: string;
};

const LEGEND_SCALE = {
  linear: "linear",
  sequential: "sequential",
  quantile: "quantile",
};

type Props = {
  min: number;
  max: number;
  formatLegendLabel?: (value: number | string) => string | number;
  scale: LegendScale;
  scaleColors: readonly string[];
  style?: LegendStyle;
  unit?: string;
  info?: string;
  onMouseEnter?: () => void;
  onMouseLeave?: () => void;
  legendInterval?: number;
  /**
   * Hovered map value to mark on the ramp.
   * Linear scales place it between `min` and `max`.
   * Quantile scales place it at the centre of the matching swatch.
   */
  highlightValue?: number | null;
  /** Optional segmented control rendered above the ramp (e.g. extent scope). */
  scopeOptions?: readonly LegendScopeOption[];
  activeScope?: string;
  onScopeChange?: (value: string) => void;
  /**
   * Map corner placement, or `"inline"` when embedded in a parent overlay
   * (no absolute positioning / panel chrome — parent supplies both).
   */
  legendPosition?:
    | "top-left"
    | "top"
    | "top-right"
    | "bottom-right"
    | "bottom"
    | "bottom-left"
    | "inline";
  /**
   * When false, skip mounting the shared overlay tooltip root (parent already
   * mounts `<MapOverlayTooltip />`). Default true for standalone Legend usage.
   */
  mountOverlayTooltip?: boolean;
};

const LegendContainer: React.FC<
  PropsWithChildren<{
    paddingLeft: number;
    legendStyle: Props["style"];
    legendPosition: Props["legendPosition"];
    className?: string;
    onMouseEnter?: () => void;
    onMouseLeave?: () => void;
  }>
> = ({
  paddingLeft,
  legendStyle,
  legendPosition,
  className = "",
  children,
  ...rest
}) => {
  const isInline = legendPosition === "inline";
  const positionClass = (() => {
    switch (legendPosition) {
      case "inline":
        return "";
      case "top-left":
        return "absolute top-0 left-0 rounded-br-[6px]";
      case "top":
        return "absolute top-0 left-1/2 -translate-x-1/2 rounded-b-[6px]";
      case "top-right":
        return "absolute top-0 right-0 rounded-bl-[6px]";
      case "bottom-right":
        return "absolute bottom-0 right-0 rounded-tl-[6px]";
      case "bottom":
        return "absolute bottom-0 left-1/2 -translate-x-1/2 rounded-t-[6px]";
      case "bottom-left":
        return "absolute bottom-0 left-0 rounded-tr-[6px]";
      default:
        return "absolute bottom-0 right-0 rounded-tl-[6px]";
    }
  })();

  return (
    <div
      {...rest}
      style={{
        paddingLeft: `${paddingLeft}px`,
      }}
      className={`shrink-0 ${isInline ? "py-0 pr-0" : "py-[12px] pr-[20px]"} ${
        isInline ? "" : mapOverlayPanelClass(legendStyle ?? "light", { placement: "bottom-right" })
      } ${positionClass} ${className}`}
    >
      {children}
    </div>
  );
};

const SeqTickContainer: React.FC<
  PropsWithChildren<{
    isOneValueData: boolean;
    symbolWidth: number;
    className?: string;
  }>
> = ({ isOneValueData, symbolWidth, className = "", children }) => (
  <div
    className={`flex justify-between relative ${className}`}
    style={{
      width: `${symbolWidth / (isOneValueData ? 6 : 1)}px`,
      marginTop: -LEGEND_Y_PADDING,
    }}
  >
    {children}
  </div>
);

const LabelContainer: React.FC<
  PropsWithChildren<{
    labelContainerWidth: number;
    minLabelWidth: number;
    isOneValueData: boolean;
    symbolWidth: number;
    className?: string;
  }>
> = ({
  labelContainerWidth,
  minLabelWidth,
  isOneValueData,
  symbolWidth,
  className = "",
  children,
}) => (
  <div
    className={`relative flex h-[16px] mt-1 mb-2 text-[12px] font-normal ${
      isOneValueData ? "justify-center" : "justify-between"
    } ${className}`}
    style={{
      width: `${
        isOneValueData
          ? symbolWidth / LEGEND_SEQUENTIAL.above2xl.intervals
          : labelContainerWidth
      }px`,
      marginLeft: isOneValueData ? 0 : -minLabelWidth / 2,
    }}
  >
    {children}
  </div>
);

const Label: React.FC<
  PropsWithChildren<{
    styleProp: Props["style"];
    marginLeft: number;
    className?: string;
  }>
> = ({ styleProp, marginLeft, className = "", children }) => (
  <span
    className={`text-[12px] absolute ${
      styleProp === "dark" ? "text-white" : "text-black"
    } ${className}`}
    style={{
      marginLeft,
    }}
  >
    {children}
  </span>
);

const SequentialLegendContainer: React.FC<
  PropsWithChildren<{ isOneValueData: boolean }>
> = ({ isOneValueData, children }) => (
  <div
    className={`flex flex-col ${
      isOneValueData ? "items-center" : "items-start"
    }`}
  >
    {children}
  </div>
);

/**
 * Upward caret under the ramp.
 * `position` is 0–1 across `width` (the colour bar, in px).
 * Drawn in SVG user units — a CSS % translate on an SVG is relative to the
 * viewport, which shifts the caret off the bar.
 */
const LegendValueMarker: React.FC<{
  position: number;
  width: number;
  legendStyle: LegendStyle;
}> = ({ position, width, legendStyle }) => {
  const tip = position * width;
  return (
    <svg
      aria-hidden
      width={width}
      height="7"
      viewBox={`0 0 ${width} 7`}
      overflow="visible"
      className="pointer-events-none absolute top-[15px] left-0 z-10"
    >
      <polygon
        points={`${tip - 5},7 ${tip + 5},7 ${tip},0`}
        className={legendStyle === "dark" ? "fill-white" : "fill-black"}
      />
    </svg>
  );
};

const SeqColourSymbol: React.FC<{
  isOneValueData: boolean;
  seqColourString: string;
  oneValueColour: string;
  symbolWidth: number;
  highlightPosition?: number;
  legendStyle?: LegendStyle;
  className?: string;
}> = ({
  isOneValueData,
  seqColourString,
  oneValueColour,
  symbolWidth,
  highlightPosition,
  legendStyle = "light",
  className = "",
}) => (
  <div
    className={`relative shrink-0 ${className}`}
    style={{
      width: `${symbolWidth / (isOneValueData ? 6 : 1)}px`,
      height: LEGEND_SYMBOL_HEIGHT,
      background: isOneValueData
        ? oneValueColour
        : `linear-gradient(to right, ${seqColourString})`,
    }}
  >
    {highlightPosition !== undefined ? (
      <LegendValueMarker
        position={highlightPosition}
        width={symbolWidth / (isOneValueData ? 6 : 1)}
        legendStyle={legendStyle}
      />
    ) : null}
  </div>
);

/** Coerce a hovered feature field into a legend marker value. */
export function legendHighlightValue(raw: unknown): number | null {
  if (typeof raw === "number") {
    return Number.isFinite(raw) ? raw : null;
  }
  if (typeof raw === "string" && raw.trim() !== "") {
    const value = Number(raw);
    return Number.isFinite(value) ? value : null;
  }
  return null;
}

const scopeLabelClass =
  "min-w-0 whitespace-nowrap cursor-pointer transition-colors duration-150 ease-out text-[12px] font-medium leading-tight";

const ScopeToggle: React.FC<{
  options: readonly LegendScopeOption[];
  active?: string;
  onChange?: (value: string) => void;
  styleProp: LegendStyle;
}> = ({ options, active, onChange, styleProp }) => (
  <RadioCheckboxGroup
    idPrefix="legend-scope"
    useRadioMode
    tone={styleProp}
    className="legend-scope__container mb-2 w-full justify-center gap-x-3"
    labelClassName={scopeLabelClass}
    items={options.map((option) => ({
      label: option.label,
      value: option.value,
      disabled: option.disabled,
      dataTooltipId:
        option.disabled && option.title ? MAP_OVERLAY_TOOLTIP_ID : undefined,
      dataTooltipContent:
        option.disabled && option.title ? option.title : undefined,
    }))}
    selected={Object.fromEntries(
      options.map((option) => [option.value, option.value === active]),
    )}
    onChange={(value) => onChange?.(value)}
  />
);

const SeqTick: React.FC<{ styleProp: LegendStyle }> = ({ styleProp }) => (
  <div
    className={`h-[16px] border-l-[1.5px] ${styleProp === "dark" ? "border-white" : "border-black"}`}
  />
);

const QuantileColourSymbol: React.FC<{
  colour: string;
  className?: string;
}> = ({ colour, className = "" }) => (
  <div
    className={`w-[24px] h-[12px] ${className}`}
    style={{
      backgroundColor: colour,
      width: LEGEND_SYMBOL_WIDTH,
      height: LEGEND_SYMBOL_HEIGHT,
    }}
  />
);

const UnitContainer: React.FC<
  PropsWithChildren<
    {
      styleProp: string;
      maxWidth: number;
      className?: string;
    } & React.HTMLAttributes<HTMLDivElement>
  >
> = ({ styleProp, maxWidth, className = "", children, ...rest }) => (
  <div
    {...rest}
    className={`w-full text-center text-[12px] font-medium tracking-[0.36px] text-balance break-words ${
      styleProp === "light" ? "text-black" : "text-white"
    } ${className}`}
    style={{
      maxWidth,
    }}
  >
    {children}
  </div>
);

// https://stackoverflow.com/a/21015393
const getTextWidth: {
  (text: string, font?: string): number;
  canvas?: HTMLCanvasElement;
} = (text, font): number => {
  if (typeof document === "undefined") return 0;
  // re-use canvas object for improved performance
  getTextWidth.canvas = getTextWidth.canvas || document.createElement("canvas");
  const canvas = getTextWidth.canvas;
  const context = canvas.getContext("2d");
  (context || { font: "" }).font = font || "normal 12px ui-sans-serif";
  const metrics = context?.measureText(text);
  return metrics?.width || 0;
};

const getlabelContainerWidth = ({
  min,
  max,
  legendSymbolContainerWidth,
}: {
  min: number | string;
  max: number | string;
  legendSymbolContainerWidth: number;
}): {
  minLabelWidth: number;
  maxLabelWidth: number;
  labelContainerWidth: number;
} => {
  const minLabelWidth = getTextWidth(String(min));
  const maxLabelWidth = getTextWidth(String(max));
  const labelContainerWidth = Math.round(
    minLabelWidth / 2 + maxLabelWidth / 2 + legendSymbolContainerWidth,
  );

  return { minLabelWidth, maxLabelWidth, labelContainerWidth };
};

/** Round legend tick labels — 1 decimal when |value| > 1, else 2. */
function formatLegendExtent(value: number): number {
  return Number(Math.abs(value) > 1 ? value.toFixed(1) : value.toFixed(2));
}

/**
 * 0–1 position of the centre of the equal-width swatch that contains `value`.
 * Bins match `scaleQuantile` on `[min, max]` (a boundary value belongs to the next swatch).
 */
function quantileSwatchCenter(
  value: number,
  min: number,
  max: number,
  swatchCount: number,
): number {
  if (swatchCount <= 1) return 0.5;
  const span = max - min;
  const index =
    span === 0
      ? swatchCount - 1
      : Math.min(
          swatchCount - 1,
          Math.max(0, Math.floor(((value - min) / span) * swatchCount)),
        );
  const total =
    swatchCount * LEGEND_SYMBOL_WIDTH + (swatchCount - 1) * LEGEND_SYMBOL_GAP;
  const center =
    index * (LEGEND_SYMBOL_WIDTH + LEGEND_SYMBOL_GAP) + LEGEND_SYMBOL_WIDTH / 2;
  return center / total;
}

const MapLegend = ({
  min = 0,
  max = 0,
  formatLegendLabel = (value) => value,
  scale = "quantile",
  scaleColors = [],
  style = "light", // "light" | "dark",
  unit = "",
  info = "",
  onMouseEnter = () => {},
  onMouseLeave = () => {},
  legendInterval = LEGEND_SEQUENTIAL.above2xl.intervals,
  highlightValue = null,
  legendPosition = "bottom-right",
  scopeOptions,
  activeScope,
  onScopeChange,
  mountOverlayTooltip = true,
}: Props) => {
  const intervalCount = legendInterval || LEGEND_SEQUENTIAL.above2xl.intervals;
  const sequentialSymbolWidth =
    intervalCount === LEGEND_SEQUENTIAL.belowLg.intervals
      ? LEGEND_SEQUENTIAL.belowLg.width
      : intervalCount === LEGEND_SEQUENTIAL.below2xl.intervals
        ? LEGEND_SEQUENTIAL.below2xl.width
        : intervalCount === LEGEND_SEQUENTIAL.above2xl.intervals
          ? LEGEND_SEQUENTIAL.above2xl.width
          : LEGEND_SEQUENTIAL.intervalWidth * intervalCount;

  const legendSymbolWidth =
    scale === "quantile"
      ? scaleColors.length * LEGEND_SYMBOL_WIDTH +
        (scaleColors.length - 1) * LEGEND_SYMBOL_GAP
      : sequentialSymbolWidth;

  const isQuantile = scale && scale === LEGEND_SCALE.quantile;

  const labelInterval = (max - min) / intervalCount;

  const labelSlots = Array.from({ length: intervalCount }, (_, position) => ({
    position,
    label: formatLegendLabel(
      formatLegendExtent(min + position * labelInterval),
    ),
  }));
  labelSlots.push({
    position: intervalCount,
    label: formatLegendLabel(formatLegendExtent(max)),
  });

  const { minLabelWidth, labelContainerWidth } = getlabelContainerWidth({
    min: labelSlots[0]?.label,
    max: labelSlots[labelSlots.length - 1]?.label,
    legendSymbolContainerWidth: legendSymbolWidth,
  });

  const isSequentialOneValueData = !isQuantile && min >= 0 && min === max;
  const highlightPosition =
    highlightValue != null && Number.isFinite(highlightValue)
      ? isQuantile
        ? quantileSwatchCenter(highlightValue, min, max, scaleColors.length)
        : min === max
          ? 0.5
          : Math.min(1, Math.max(0, (highlightValue - min) / (max - min)))
      : undefined;
  const renderQuantileColourSymbol = () => (
    <div className="legend-colour-symbol__container relative mb-2 flex gap-0.5">
      {scaleColors.map((colour, index) => (
        <QuantileColourSymbol
          key={`${index}-${colour}`}
          className="legend-colour-symbol__item"
          colour={colour}
        />
      ))}
      {highlightPosition !== undefined ? (
        <LegendValueMarker
          position={highlightPosition}
          width={legendSymbolWidth}
          legendStyle={style}
        />
      ) : null}
    </div>
  );

  const renderSequentialTicks = () => (
    <SeqTickContainer
      className="legend-tick-sequential__container"
      isOneValueData={isSequentialOneValueData}
      symbolWidth={sequentialSymbolWidth}
    >
      {(isSequentialOneValueData
        ? [{ position: 0 }, { position: 1 }]
        : labelSlots
      ).map(({ position }) => (
        <SeqTick
          key={
            isSequentialOneValueData
              ? `one-value-tick-${position}`
              : `tick-${position}`
          }
          styleProp={style}
        />
      ))}
    </SeqTickContainer>
  );

  const renderLabels = () => (
    <LabelContainer
      className="legend-label__container"
      labelContainerWidth={labelContainerWidth}
      minLabelWidth={minLabelWidth}
      isOneValueData={isSequentialOneValueData}
      symbolWidth={sequentialSymbolWidth}
    >
      {(isSequentialOneValueData ? [labelSlots[0]] : labelSlots).map(
        ({ position, label }) => {
          const marginLeft =
            (legendSymbolWidth * position) / intervalCount -
            getTextWidth(label.toString()) / 2 +
            minLabelWidth / 2;
          return (
            <Label
              className="legend-label__label"
              key={`label-${position}`}
              styleProp={style}
              marginLeft={marginLeft}
            >
              {label}
            </Label>
          );
        },
      )}
    </LabelContainer>
  );

  const paddingLeft =
    (legendPosition === "inline" ? 0 : LEGEND_X_PADDING) +
    (isSequentialOneValueData ? 0 : minLabelWidth / 2);

  const seqColourString =
    (Array.isArray(scaleColors) && scaleColors.join(", ")) || "";

  return (
    <LegendContainer
      paddingLeft={paddingLeft}
      legendStyle={style}
      legendPosition={legendPosition}
      className="legend__container"
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      {scopeOptions && scopeOptions.length > 0 && (
        <ScopeToggle
          options={scopeOptions}
          active={activeScope}
          onChange={onScopeChange}
          styleProp={style}
        />
      )}
      {isQuantile ? (
        <>
          {renderQuantileColourSymbol()}
          {renderLabels()}
          {unit && (
            <UnitContainer
              data-tooltip-id={info ? MAP_OVERLAY_TOOLTIP_ID : undefined}
              data-tooltip-content={info || undefined}
              className="unit-container"
              styleProp={style}
              maxWidth={labelContainerWidth}
            >
              {unit}
            </UnitContainer>
          )}
        </>
      ) : (
        <SequentialLegendContainer isOneValueData={isSequentialOneValueData}>
          <SeqColourSymbol
            className="legend-colour-symbol__container"
            isOneValueData={isSequentialOneValueData}
            seqColourString={seqColourString}
            symbolWidth={sequentialSymbolWidth}
            oneValueColour={
              isSequentialOneValueData && min <= 0
                ? scaleColors[0]
                : scaleColors[scaleColors.length - 1]
            }
            highlightPosition={highlightPosition}
            legendStyle={style}
          />
          {renderSequentialTicks()}
          {renderLabels()}
          {unit && (
            <UnitContainer
              data-tooltip-id={info ? MAP_OVERLAY_TOOLTIP_ID : undefined}
              data-tooltip-content={info || undefined}
              className="unit-container hover:cursor-pointer"
              styleProp={style}
              maxWidth={labelContainerWidth}
            >
              {unit}
            </UnitContainer>
          )}
        </SequentialLegendContainer>
      )}
      {mountOverlayTooltip ? <MapOverlayTooltip uiStyle={style} /> : null}
    </LegendContainer>
  );
};

export default MapLegend;
