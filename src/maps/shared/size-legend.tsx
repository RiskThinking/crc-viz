import type React from "react";
import type { LegendStyle } from "./legend";
import { mapOverlayPanelClass } from "./overlay";
import { THEME_COLORS } from "./theme";

const formatNumberIntl = (n: number, options?: Intl.NumberFormatOptions) =>
  new Intl.NumberFormat(undefined, options).format(n);

/** Neutral fill for size-key glyphs on light basemaps. */
const SIZE_LEGEND_SYMBOL_COLOR = THEME_COLORS["neutrals-mid-gray"];

function sizeLegendSymbolColors(style: LegendStyle): {
  body: string;
  topFace: string;
} {
  if (style === "dark") {
    return {
      // Front/side body — muted so vertical faces are not pure white.
      body: THEME_COLORS["neutrals-light-gray"],
      // Flat top stays brighter for the lit face.
      topFace: THEME_COLORS.white,
    };
  }
  return {
    body: SIZE_LEGEND_SYMBOL_COLOR,
    topFace: THEME_COLORS["neutrals-gen-borders"],
  };
}

/** Circle diameters (px) — mirrors globe-band 3→10px radius (shown as diameter). */
const CIRCLE_LEGEND_SIZES_PX = [6, 11, 15, 20] as const;
/** Hex-column footprint: shared flat-to-flat width; heights scale. */
const COLUMN_LEGEND_WIDTH_PX = 10;
const COLUMN_LEGEND_HEIGHTS_PX = [2, 8, 14, 20] as const;
const COLUMN_LEGEND_TALLEST_PX =
  COLUMN_LEGEND_HEIGHTS_PX[COLUMN_LEGEND_HEIGHTS_PX.length - 1];

/**
 * A single count (one extrema, or min = max) is not a size scale.
 * Show only the tallest column for that value.
 */
function columnLegendHeights(
  domain: { min: number; max: number } | null | undefined,
): readonly number[] {
  if (
    domain != null &&
    Number.isFinite(domain.min) &&
    domain.min === domain.max
  ) {
    return [COLUMN_LEGEND_TALLEST_PX];
  }
  return COLUMN_LEGEND_HEIGHTS_PX;
}

function hexagonPoints(
  cx: number,
  cy: number,
  radiusX: number,
  radiusY: number,
): string {
  // Flat-top hex — matches H3 cell orientation in plan view.
  const anglesDeg = [0, 60, 120, 180, 240, 300] as const;
  return anglesDeg
    .map((deg) => {
      const a = (deg * Math.PI) / 180;
      return `${cx + radiusX * Math.cos(a)},${cy + radiusY * Math.sin(a)}`;
    })
    .join(" ");
}

/**
 * Isometric hexagonal prism (hex horizontal cross-section), not a cylinder.
 */
const ColumnLegendSymbol: React.FC<{
  width: number;
  height: number;
  styleProp: LegendStyle;
}> = ({ width, height, styleProp }) => {
  const shaftHeight = Math.max(height, 2);
  const { body, topFace } = sizeLegendSymbolColors(styleProp);
  // Squash the plan hex so the top face reads in ¾ view.
  const radiusX = width / 2;
  const radiusY = Math.max(2, width * 0.32);
  const cx = radiusX;
  const topCy = radiusY;
  const botCy = topCy + shaftHeight;
  const svgW = width;
  const svgH = shaftHeight + radiusY * 2;

  // Visible side faces: SE + SW rims of the flat-top hex (indices 0–1–2… from east).
  // Flat-top verts: 0 E, 1 SE, 2 SW, 3 W, 4 NW, 5 NE.
  const vert = (i: number, cy: number): [number, number] => {
    const a = (i * 60 * Math.PI) / 180;
    return [cx + radiusX * Math.cos(a), cy + radiusY * Math.sin(a)];
  };
  const [e0, e1, e2, e3] = [0, 1, 2, 3].map((i) => vert(i, topCy));
  const [b0, b1, b2, b3] = [0, 1, 2, 3].map((i) => vert(i, botCy));

  const sideLeft = `${e2[0]},${e2[1]} ${e3[0]},${e3[1]} ${b3[0]},${b3[1]} ${b2[0]},${b2[1]}`;
  const sideFront = `${e1[0]},${e1[1]} ${e2[0]},${e2[1]} ${b2[0]},${b2[1]} ${b1[0]},${b1[1]}`;
  const sideRight = `${e0[0]},${e0[1]} ${e1[0]},${e1[1]} ${b1[0]},${b1[1]} ${b0[0]},${b0[1]}`;

  const sideLeftShade =
    styleProp === "dark" ? "rgba(0,0,0,0.28)" : "rgba(0,0,0,0.22)";
  // Dark mode: soft shade on the front face so it is not as bright as the top.
  const sideFrontShade = styleProp === "dark" ? "rgba(0,0,0,0.16)" : null;
  const sideRightShade =
    styleProp === "dark" ? "rgba(0,0,0,0.12)" : "rgba(0,0,0,0.1)";

  return (
    <svg
      aria-hidden
      className="shrink-0 overflow-visible"
      width={svgW}
      height={svgH}
      viewBox={`0 0 ${svgW} ${svgH}`}
    >
      {/* Sides under the top face (hex plan extruded). */}
      <polygon points={sideLeft} fill={body} />
      <polygon points={sideLeft} fill={sideLeftShade} />
      <polygon points={sideFront} fill={body} />
      {sideFrontShade ? (
        <polygon points={sideFront} fill={sideFrontShade} />
      ) : null}
      <polygon points={sideRight} fill={body} />
      <polygon points={sideRight} fill={sideRightShade} />
      {/* Hexagonal top — horizontal cross-section. */}
      <polygon
        points={hexagonPoints(cx, topCy, radiusX, radiusY)}
        fill={topFace}
      />
    </svg>
  );
};

/** Compact counts for legend extremes (e.g. 12.4k). */
function formatCountLegendValue(
  value: number,
  formatNumber: (n: number, options?: Intl.NumberFormatOptions) => string,
): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  if (abs >= 1000) {
    const scaled = value / 1000;
    const rounded =
      Math.abs(scaled) >= 10
        ? Math.round(scaled)
        : Math.round(scaled * 10) / 10;
    return `${formatNumber(rounded)}k`;
  }
  return formatNumber(Math.round(value));
}

/** Fixed slot width for column spacing — labels overlay and do not widen gaps. */
const SIZE_LEGEND_SLOT_WIDTH_PX = 22;
/** Room under glyphs for absolute extreme labels (12px type + margin). */
const SIZE_LEGEND_LABEL_RESERVE_PX = 20;
/** Match colour legend horizontal padding (`LEGEND_X_PADDING`). */
const SIZE_LEGEND_EDGE_PADDING_PX = 20;
const SIZE_LEGEND_LABEL_FONT = "normal 12px ui-sans-serif";

/** Canvas text width — same approach as the colour legend labels. */
const getLegendLabelWidth: {
  (text: string): number;
  canvas?: HTMLCanvasElement;
} = (text) => {
  if (typeof document === "undefined") return 0;
  getLegendLabelWidth.canvas =
    getLegendLabelWidth.canvas || document.createElement("canvas");
  const context = getLegendLabelWidth.canvas.getContext("2d");
  if (!context) return 0;
  context.font = SIZE_LEGEND_LABEL_FONT;
  return context.measureText(text).width;
};

/** Extra inset when a centered label is wider than its symbol slot. */
function extremeLabelSidePad(label: string): number {
  return Math.max(
    0,
    (getLegendLabelWidth(label) - SIZE_LEGEND_SLOT_WIDTH_PX) / 2,
  );
}

const SizeLegendRow: React.FC<{
  minValue: number | null;
  maxValue: number | null;
  styleProp: LegendStyle;
  /** Label for the min and max values. */
  formatLabel: (n: number) => string;
  /** Legend title under the symbols. */
  title?: string;
  symbols: React.ReactNode[];
  /** Rendered before the title under the bars (e.g. height eye toggle). */
  titleAccessory?: React.ReactNode;
  /**
   * Dim glyphs and title when height is off (layout stays). Extreme labels
   * render only while height is on.
   */
  contentEnabled?: boolean;
}> = ({
  minValue,
  maxValue,
  styleProp,
  formatLabel,
  title,
  symbols,
  titleAccessory,
  contentEnabled = true,
}) => {
  // Match colour-ramp labels: 12px, full contrast.
  const extremeLabelClass = `whitespace-nowrap text-center text-[12px] font-normal leading-none tabular-nums ${
    styleProp === "dark" ? "text-white" : "text-black"
  }`;
  // Same type treatment as the gradient unit title / scope radio labels.
  const titleClass = `text-center text-[12px] font-medium leading-none tracking-[0.36px] ${
    styleProp === "light" ? "text-black" : "text-white"
  }`;
  const last = symbols.length - 1;
  // No measured range yet (first view with no hexes): keep the glyphs, omit
  // the extreme labels entirely — a dash still reads as an empty scale.
  const minLabel =
    minValue != null && maxValue != null ? formatLabel(minValue) : "";
  const maxLabel =
    minValue != null && maxValue != null ? formatLabel(maxValue) : "";
  const hasExtrema = minLabel !== "";
  // Numbers only while height is on. The slot under the columns stays so the
  // glyphs do not jump when the eye toggles or the range is still unknown.
  const showLabels = contentEnabled && hasExtrema;
  // Keep gap between columns fixed; pad the row so overflowing extreme labels
  // still sit SIZE_LEGEND_EDGE_PADDING_PX from the panel edge (like colour legend).
  const rowPadLeft = showLabels ? extremeLabelSidePad(minLabel) : 0;
  const rowPadRight = showLabels ? extremeLabelSidePad(maxLabel) : 0;
  const dimClass = contentEnabled
    ? "opacity-100"
    : "opacity-35 transition-opacity duration-150";

  return (
    <div className="flex w-full flex-col items-center">
      <div
        className={`flex items-end justify-center gap-3.5 transition-opacity duration-150 ${dimClass}`}
        aria-hidden={!contentEnabled}
        style={{
          // Keep the label slot even when the range is unknown so the columns
          // stay on the same baseline as they do with min/max underneath.
          paddingBottom: SIZE_LEGEND_LABEL_RESERVE_PX,
          paddingLeft: rowPadLeft,
          paddingRight: rowPadRight,
        }}
      >
        {symbols.map((symbol, i) => {
          const showExtreme = showLabels && (i === 0 || i === last);
          const label = i === 0 ? minLabel : i === last ? maxLabel : null;
          const slotKey = i === 0 ? "min" : i === last ? "max" : `mid-${i}`;
          return (
            <div
              key={slotKey}
              className="relative flex shrink-0 flex-col items-center"
              style={{ width: SIZE_LEGEND_SLOT_WIDTH_PX }}
            >
              {symbol}
              {showExtreme && label != null ? (
                <span
                  className={`pointer-events-none absolute top-full mt-2 left-1/2 -translate-x-1/2 ${extremeLabelClass}`}
                >
                  {label}
                </span>
              ) : null}
            </div>
          );
        })}
      </div>
      {/* gap-2 matches colour-legend radio ↔ label spacing. Eye stays full contrast. */}
      {title || titleAccessory ? (
        <div className="mt-2 flex items-center justify-center gap-2">
          {titleAccessory}
          {title ? (
            <div
              className={`${titleClass} transition-opacity duration-150 ${dimClass}`}
            >
              {title}
            </div>
          ) : null}
        </div>
      ) : null}
    </div>
  );
};

export type SizeLegendProps = {
  showCircles?: boolean;
  showColumns?: boolean;
  circleDomain?: { min: number; max: number } | null;
  columnDomain?: { min: number; max: number } | null;
  style?: LegendStyle;
  formatNumber?: (n: number, options?: Intl.NumberFormatOptions) => string;
  /** Label for the min and max values. Defaults to compact counts (12.4k). */
  formatLabel?: (n: number) => string;
  /** Legend title under the symbols. */
  title?: string;
  /** Circle colour. Defaults to the neutral gray. */
  symbolColor?: string;
  /** Light-mode inset edge for pale globe / blend backgrounds. */
  elevated?: boolean;
  /**
   * When true, skip the outer panel chrome (parent already provides it —
   * e.g. HazardLegends with a height eye toggle).
   */
  bare?: boolean;
  /** Before the title under the bars (column row preferred). */
  titleAccessory?: React.ReactNode;
  /** Stretch to parent width (stacked legends matching the colour panel). */
  fillWidth?: boolean;
  /** Drop the legend's own padding: the parent sets the spacing. */
  flush?: boolean;
  /**
   * When false, dim symbols and title but keep layout (height eye off).
   * Extreme labels are omitted. Title accessory (eye) stays full contrast.
   */
  contentEnabled?: boolean;
};

/**
 * Globe-circle / mercator-column size key for MapLibre layers.
 * Column glyphs render before a domain exists. Extreme labels appear only
 * while height is on and a min/max is known. A single value (min = max)
 * uses the tallest column alone.
 */
export function SizeLegend({
  showCircles,
  showColumns,
  circleDomain,
  columnDomain,
  style: styleProp = "light",
  formatNumber = formatNumberIntl,
  formatLabel,
  title,
  symbolColor: symbolColorProp,
  elevated = false,
  bare = false,
  titleAccessory,
  fillWidth = false,
  flush = false,
  contentEnabled = true,
}: SizeLegendProps) {
  const showCircleRow = Boolean(showCircles && circleDomain);
  const showColumnRow = Boolean(showColumns);
  if (!showCircleRow && !showColumnRow) return null;

  const symbolColor = symbolColorProp ?? sizeLegendSymbolColors(styleProp).body;
  const format =
    formatLabel ?? ((n: number) => formatCountLegendValue(n, formatNumber));
  const borderClass =
    styleProp === "dark" ? "border-white/40" : "border-black/25";
  // Height toggle belongs with the column key; fall back to circles if only that shows.
  const circleAccessory = showColumnRow ? undefined : titleAccessory;
  const columnAccessory = titleAccessory;

  return (
    <div
      className={`flex flex-col items-center justify-end ${
        flush ? "" : "py-[12px]"
      } ${fillWidth ? "w-full" : "shrink-0"} ${
        bare
          ? ""
          : `rounded-tl-[6px] ${mapOverlayPanelClass(styleProp, { elevated, placement: "bottom-right" })}`
      }`}
      style={
        flush
          ? undefined
          : {
              paddingLeft: SIZE_LEGEND_EDGE_PADDING_PX,
              paddingRight: SIZE_LEGEND_EDGE_PADDING_PX,
            }
      }
    >
      {showCircleRow && circleDomain ? (
        <SizeLegendRow
          minValue={circleDomain.min}
          maxValue={circleDomain.max}
          styleProp={styleProp}
          formatLabel={format}
          title={title}
          titleAccessory={circleAccessory}
          contentEnabled={contentEnabled}
          symbols={CIRCLE_LEGEND_SIZES_PX.map((size) => (
            <span
              key={`circle-${size}`}
              aria-hidden
              className={`shrink-0 rounded-full border ${borderClass}`}
              style={{
                width: size,
                height: size,
                backgroundColor: symbolColor,
              }}
            />
          ))}
        />
      ) : null}
      {showColumnRow ? (
        <SizeLegendRow
          minValue={columnDomain?.min ?? null}
          maxValue={columnDomain?.max ?? null}
          styleProp={styleProp}
          formatLabel={format}
          title={title}
          titleAccessory={columnAccessory}
          contentEnabled={contentEnabled}
          symbols={columnLegendHeights(columnDomain).map((height) => (
            <ColumnLegendSymbol
              key={`column-${height}`}
              width={COLUMN_LEGEND_WIDTH_PX}
              height={height}
              styleProp={styleProp}
            />
          ))}
        />
      ) : null}
    </div>
  );
}
