import { chartAriaProps, describeChart } from "../shared/accessibility";
import { ArcElement, Chart as ChartJS, DoughnutController, type ChartOptions } from "chart.js";
import { color as parseColor } from "d3-color";
import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Doughnut } from "react-chartjs-2";
import { THEME_COLORS } from "../../maps/shared/theme";
import {
  DEFAULT_CURVE_COLORS,
  DEFAULT_FONT_SIZES,
  FONT_FAMILY,
  formatValue,
  type ChartFontSizes,
} from "../shared";

ChartJS.register(DoughnutController, ArcElement);

export type DonutSlice = {
  /** Stable key, also passed back to `onSliceClick`. */
  id: string;
  /** Legend and centre-text name. */
  label: string;
  /**
   * The slice's value, in the chart's unit (a percentage by default). Slices are sized by their share of the total.
   * A missing value (null, undefined, NaN) leaves the slice out; when no slice has a value the ring shows `noDataLabel`.
   */
  value: number | null | undefined;
  /** Slice colour. Default: the default categorical palette, in order. */
  color?: string;
};

/**
 * Text sizes in px. Unset sizes scale with the ring (shown here at full size,
 * about 400px across); a size you set is used as is.
 */
export type DonutFontSizes = Pick<ChartFontSizes, "legend"> & {
  /** Pill above the title, e.g. "FOCUS:". Default 14. */
  label?: number;
  /** Entity name in the centre. Default 14. */
  title?: number;
  /** Figure under the title. Default 44. */
  titleValue?: number;
  /** Hovered slice's value. Default 44. */
  hoverValue?: number;
  /** "Attribution from" line. Default 14. */
  hoverCaption?: number;
  /** Hovered slice's name. Default 14. */
  hoverName?: number;
  /** Entity name, below the dashed line. Default 14. */
  hoverTitle?: number;
  /** Entity figure, below the entity name. Default 24. */
  hoverTitleValue?: number;
};

export type DonutChartProps = {
  /** Text alternative for screen readers. Default: a summary of the chart kind, axes and series names. */
  ariaLabel?: string;
  slices: DonutSlice[];
  /** Name shown in the centre of the ring, e.g. the entity or portfolio. Optional. */
  title?: string;
  /** Figure shown under the title, e.g. "6%". Leave out when there is no score to show. */
  titleValue?: string;
  /** Optional pill above the title, e.g. "Focus:" or "Benchmark:". */
  label?: string;
  /** Centre text when no slice has a value, in place of `titleValue`. Default "No data". */
  noDataLabel?: string;
  /** Line shown above the hovered slice's name. Default "Attribution from". */
  hoverCaption?: string;
  /**
   * Slices under this share of the total (in percent) are too thin to see or
   * point at, so they are merged into one gray "Others" slice (ring and
   * legend). Default 2; set 0 to show every slice.
   */
  minSharePercent?: number;
  /** Name of the merged slice. Default "Others". */
  othersLabel?: string;
  /** Shown after slice values in the centre. Default "%". */
  unit?: string;
  /** Round hovered values down to this many decimals. Default 0. */
  valueDecimals?: number;
  /** Where the legend sits, or "none" to hide it. Default "bottom", as on the Velo charts. */
  legendPosition?: "top" | "bottom" | "left" | "right" | "none";
  /**
   * Text sizes in px. The legend defaults to 14 and stays fixed, so set it
   * from the parent to suit the screen. Centre text scales with the ring
   * unless you set a size for it; see `DonutFontSizes`.
   */
  fontSizes?: DonutFontSizes;
  /**
   * Side of the legend's colour squares, in px. Default: 6/7 of the legend
   * font size (12px at the default 14px), so the squares follow `fontSizes.legend`.
   */
  legendSwatchSize?: number;
  /** Rounding of each slice's corners, in px; 0 for square corners. Default 3, as on the Velo donut. */
  cornerRadius?: number;
  /** White gap between slices, in px. Default 2. */
  sliceGap?: number;
  /** Space between the ring and the legend, in px. Default 24. */
  legendGap?: number;
  /**
   * Sweep the ring in when it first renders. Hovering never replays it, and it
   * is skipped for viewers who prefer reduced motion. Default false, as on the
   * Velo donut.
   */
  animate?: boolean;
  /** Length of the intro animation in ms. Default 800. */
  animationDuration?: number;
  /** Called when a slice or its legend entry is clicked. */
  onSliceClick?: (slice: DonutSlice & { value: number }) => void;
};

export const DEFAULT_DONUT_MIN_SHARE_PERCENT = 2;

const OTHERS_ID = "__others__";

// Centre text scales with the ring: px at full size, cqmin when the chart is small.
const fluid = (px: number, cqmin: number) => `min(${px}px, ${cqmin}cqmin)`;

function withOpacity(colour: string, opacity: number): string {
  const parsed = parseColor(colour);
  return parsed ? parsed.copy({ opacity }).formatRgb() : colour;
}

function formatSliceValue(value: number, decimals: number, unit: string): string {
  // A real but tiny value must not read as nothing. Same rounding as formatValue,
  // checked on the number so it does not depend on the locale's digits or separators.
  if (value > 0 && Math.floor(value * 10 ** decimals) === 0) {
    return `<${formatValue(10 ** -decimals, decimals)}${unit}`;
  }
  return `${formatValue(value, decimals)}${unit}`;
}

/** What the ring shows, as text: the drawn slices (small ones merged into "Others") and the centre. */
function summarize(
  drawn: readonly { label: string; value: number }[],
  unit: string,
  decimals: number,
  centre: readonly (string | undefined)[],
): string {
  return describeChart({
    kind: "Donut chart",
    items: drawn.map((s) => `${s.label} ${formatSliceValue(s.value, decimals, unit)}`),
    noun: ["slice", "slices"],
    detail: centre.filter(Boolean).join(" ") || undefined,
  });
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.matchMedia === "function" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// Long entity names wrap, break inside very long words, and end in "…" after two lines.
const twoLines: CSSProperties = {
  display: "-webkit-box",
  WebkitBoxOrient: "vertical",
  WebkitLineClamp: 2,
  overflow: "hidden",
  overflowWrap: "anywhere",
  maxWidth: "100%",
};

const ellipsis: CSSProperties = {
  overflow: "hidden",
  textOverflow: "ellipsis",
  whiteSpace: "nowrap",
};

const NO_DATA_RING = "#e5e7eb";

export function DonutChart({
  slices,
  title,
  titleValue,
  label,
  noDataLabel = "No data",
  hoverCaption = "Attribution from",
  minSharePercent = DEFAULT_DONUT_MIN_SHARE_PERCENT,
  othersLabel = "Others",
  unit = "%",
  valueDecimals = 0,
  legendPosition = "bottom",
  fontSizes,
  legendSwatchSize,
  legendGap = 24,
  cornerRadius = 3,
  sliceGap = 2,
  animate = false,
  animationDuration = 800,
  onSliceClick,
  ariaLabel,
}: DonutChartProps) {
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  // Only the first draw animates. The sweep starts when the chart is created, so
  // from the first effect on, every later redraw (a hover, new slices) is instant.
  const introStarted = useRef(false);
  useEffect(() => {
    introStarted.current = true;
    return () => {
      introStarted.current = false;
    };
  }, []);

  const visible = useMemo(() => {
    // Missing values are left out; colours still follow the slice's place in the input.
    const coloured = slices.flatMap((slice, i) =>
      typeof slice.value === "number" && Number.isFinite(slice.value)
        ? [
            {
              ...slice,
              value: slice.value,
              color: slice.color ?? DEFAULT_CURVE_COLORS[i % DEFAULT_CURVE_COLORS.length],
            },
          ]
        : [],
    );
    const total = coloured.reduce((sum, s) => sum + Math.max(0, s.value), 0);
    const keep = (s: { value: number }) =>
      total > 0 && (Math.max(0, s.value) / total) * 100 >= minSharePercent;
    const kept = coloured.filter(keep);
    const small = coloured.filter((s) => !keep(s));
    const smallTotal = small.reduce((sum, s) => sum + Math.max(0, s.value), 0);
    // Zero-valued slices are dropped; only real values make an "Others" slice.
    return smallTotal > 0
      ? [
          ...kept,
          {
            id: OTHERS_ID,
            label: othersLabel,
            value: smallTotal,
            color: THEME_COLORS["neutrals-mid-gray"],
          },
        ]
      : kept;
  }, [slices, minSharePercent, othersLabel]);

  // Nothing to draw: a plain grey ring and a "No data" centre.
  const noData = visible.length === 0;
  const hovered = visible.find((s) => s.id === hoveredId) ?? null;
  // Everything keys off the slice that is actually on screen, so a hovered id that
  // has since gone (slices changed, or it merged into "Others") dims nothing.
  const activeId = hovered?.id ?? null;
  useEffect(() => {
    if (hoveredId && !hovered) setHoveredId(null);
  }, [hoveredId, hovered]);

  const data = useMemo(() => {
    const dim = (s: { id: string; color: string }) =>
      activeId && activeId !== s.id ? withOpacity(s.color, 0.3) : s.color;
    if (noData) {
      return {
        labels: [],
        datasets: [
          {
            data: [1],
            backgroundColor: [NO_DATA_RING],
            borderWidth: 0,
            hoverBackgroundColor: [NO_DATA_RING],
            hoverOffset: 0,
          },
        ],
      };
    }
    return {
      labels: visible.map((s) => s.label),
      datasets: [
        {
          data: visible.map((s) => Math.max(0, s.value)),
          backgroundColor: visible.map(dim),
          borderColor: "#fff",
          borderWidth: sliceGap,
          // The white gap is a stroke centred on the slice edge, so half of it cuts into
          // the slice; add that back so cornerRadius is the rounding you see.
          borderRadius: cornerRadius > 0 ? cornerRadius + sliceGap / 2 : 0,
          hoverBackgroundColor: visible.map(dim),
          hoverBorderColor: "#fff",
          hoverOffset: 0,
        },
      ],
    };
  }, [visible, noData, activeId, sliceGap, cornerRadius]);

  const options = useMemo<ChartOptions<"doughnut">>(() => {
    const hoverFadeDuration = () => (prefersReducedMotion() ? 0 : 150);
    const sliceAt = (elements: { index: number }[]) =>
      elements.length ? visible[elements[0].index] ?? null : null;
    return {
      responsive: true,
      maintainAspectRatio: false,
      animation: {
        duration: () =>
          animate && !introStarted.current && !prefersReducedMotion() ? animationDuration : 0,
      },
      // Hover dimming fades quickly, independent of the intro length.
      animations: { colors: { duration: hoverFadeDuration } },
      transitions: {
        active: { animation: { duration: hoverFadeDuration } },
        // The colour fade above would otherwise also run on every resize and flicker the slices.
        resize: { animation: { duration: 0 }, animations: { colors: { duration: 0 } } },
      },
      cutout: "80%",
      layout: { padding: 4 },
      events: ["mousemove", "mouseout", "click", "touchstart", "touchmove"],
      plugins: { legend: { display: false }, tooltip: { enabled: false } },
      onHover: (event, elements) => {
        const slice = sliceAt(elements);
        setHoveredId(slice?.id ?? null);
        const target = event.native?.target as HTMLElement | null | undefined;
        if (target) {
          target.style.cursor =
            slice && slice.id !== OTHERS_ID && onSliceClick ? "pointer" : "default";
        }
      },
      onClick: (_event, elements) => {
        const slice = sliceAt(elements);
        if (slice && slice.id !== OTHERS_ID) onSliceClick?.(slice);
      },
    };
  }, [visible, onSliceClick, animate, animationDuration]);

  const size = (key: Exclude<keyof DonutFontSizes, "legend">, px: number, cqmin: number) => {
    const set = fontSizes?.[key];
    return set === undefined ? fluid(px, cqmin) : `${set}px`;
  };
  const legendFontSize = fontSizes?.legend ?? DEFAULT_FONT_SIZES.legend;
  const swatchSize = legendSwatchSize ?? Math.round((legendFontSize * 6) / 7);
  const sideLegend = legendPosition === "left" || legendPosition === "right";
  const legendStyle: CSSProperties = sideLegend
    ? {
        display: "flex",
        flexDirection: "column",
        alignItems: "flex-start",
        justifyContent: "center",
        gap: 8,
        ...(legendPosition === "left" ? { paddingRight: legendGap } : { paddingLeft: legendGap }),
        maxWidth: "40%",
        flexShrink: 0,
      }
    : {
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        alignContent: "flex-start",
        gap: 8,
        width: "100%",
        ...(legendPosition === "top"
          ? { paddingBottom: legendGap }
          : { paddingTop: legendGap }),
      };

  return (
    <div
      style={{
        display: "flex",
        flexDirection: {
          bottom: "column",
          none: "column",
          top: "column-reverse",
          right: "row",
          left: "row-reverse",
        }[legendPosition] as CSSProperties["flexDirection"],
        justifyContent: "center",
        width: "100%",
        height: "100%",
        fontFamily: FONT_FAMILY,
      }}
    >
      <div
        // Only the ring is the image: the legend's entries are buttons and stay reachable.
        // The summary follows the ring: no slices and no score when it shows "No data".
        {...chartAriaProps(ariaLabel ?? summarize(visible, unit, valueDecimals, noData ? [title] : [title, titleValue]))}
        // Chart.js doesn't report the pointer leaving the canvas, so clear it here.
        onMouseLeave={() => setHoveredId(null)}
        style={{
          position: "relative",
          containerType: "size",
          minHeight: 0,
          minWidth: 0,
          // The ring box is square, so the legend sits right against it: under or over
          // it (full width, shrinking only when the container is short), or beside it
          // (full height, shrinking only when the container is narrow).
          ...(sideLegend
            ? { flex: "0 1 auto", height: "100%", aspectRatio: "1 / 1" }
            : { flex: "0 1 auto", width: "100%", aspectRatio: "1 / 1" }),
        }}
      >
        <Doughnut data={data} options={options} />
        <div
          style={{
            position: "absolute",
            inset: 0,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            pointerEvents: "none",
          }}
        >
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              // The ring is as wide as the box's shorter side, so the width limit
              // follows that, not the box's width, which can be much larger in a short, wide box.
              maxWidth: "62cqmin",
              textAlign: "center",
            }}
          >
            {hovered ? (
              <>
                <div
                  style={{
                    fontSize: size("hoverValue", 44, 11),
                    fontWeight: 700,
                    lineHeight: 1.1,
                    color: hovered.color,
                  }}
                >
                  {formatSliceValue(hovered.value, valueDecimals, unit)}
                </div>
                <div
                  style={{
                    fontSize: size("hoverCaption", 14, 3.6),
                    fontWeight: 600,
                    marginTop: 4,
                    color: hovered.color,
                  }}
                >
                  {hoverCaption}
                </div>
                <div
                  style={{
                    ...ellipsis,
                    maxWidth: "100%",
                    fontSize: size("hoverName", 14, 3.6),
                    fontWeight: 700,
                    textDecoration: "underline",
                    marginTop: 8,
                    color: hovered.color,
                  }}
                >
                  {hovered.label}
                </div>
                {title || titleValue ? (
                  <div
                    style={{
                      width: "100%",
                      borderTop: "1px dashed #d1d5db",
                      margin: "10px 0",
                    }}
                  />
                ) : null}
                {title ? (
                  <div
                    style={{
                      ...twoLines,
                      fontSize: size("hoverTitle", 14, 3.6),
                      fontWeight: 500,
                      color: "#333",
                    }}
                  >
                    {titleValue ? `${title}:` : title}
                  </div>
                ) : null}
                {titleValue ? (
                  <div
                    style={{
                      fontSize: size("hoverTitleValue", 24, 6),
                      fontWeight: 700,
                      color: "#595a5a",
                    }}
                  >
                    {titleValue}
                  </div>
                ) : null}
              </>
            ) : (
              <>
                {label ? (
                  <div
                    style={{
                      border: "1px solid #333",
                      borderRadius: 16,
                      padding: "2px 16px",
                      fontSize: size("label", 14, 3.6),
                      marginBottom: 8,
                      color: "#333",
                    }}
                  >
                    {label}
                  </div>
                ) : null}
                {title ? (
                  <div
                    style={{
                      ...twoLines,
                      fontSize: size("title", 14, 3.6),
                      fontWeight: 600,
                      color: "#333",
                    }}
                  >
                    {title}
                  </div>
                ) : null}
                {noData ? (
                  <div
                    style={{
                      fontSize: size("title", 14, 3.6),
                      fontWeight: 600,
                      color: "#595a5a",
                      marginTop: 4,
                    }}
                  >
                    {noDataLabel}
                  </div>
                ) : titleValue ? (
                  <div
                    style={{
                      fontSize: size("titleValue", 44, 11),
                      lineHeight: 1.15,
                      backgroundImage: "linear-gradient(180deg, #8b1d1d, #5c1212)",
                      WebkitBackgroundClip: "text",
                      backgroundClip: "text",
                      color: "transparent",
                      WebkitTextFillColor: "transparent",
                    }}
                  >
                    {titleValue}
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>
      {legendPosition === "none" ? null : (
      <div style={legendStyle}>
        {visible.map((slice) => (
          <button
            key={slice.id}
            type="button"
            title={slice.label}
            onMouseEnter={() => setHoveredId(slice.id)}
            onMouseLeave={() => setHoveredId(null)}
            onFocus={() => setHoveredId(slice.id)}
            onBlur={() => setHoveredId(null)}
            onClick={() => slice.id !== OTHERS_ID && onSliceClick?.(slice)}
            style={{
              display: "flex",
              alignItems: "center",
              gap: 6,
              minWidth: 0,
              maxWidth: "100%",
              padding: 0,
              border: "none",
              outline: "none",
              background: "transparent",
              font: "inherit",
              fontSize: legendFontSize,
              color: "#000",
              cursor: onSliceClick && slice.id !== OTHERS_ID ? "pointer" : "default",
              fontWeight: activeId === slice.id ? 700 : 400,
            }}
          >
            <span
              style={{
                flexShrink: 0,
                width: swatchSize,
                height: swatchSize,
                background: slice.color,
              }}
            />
            {/* The bold twin reserves the bold width, so hovering (which bolds the entry)
                never resizes the legend or shifts the ring beside it. */}
            <span style={{ display: "grid", gridTemplateColumns: "minmax(0, max-content)", minWidth: 0 }}>
              <span style={{ ...ellipsis, gridArea: "1 / 1" }}>{slice.label}</span>
              <span
                aria-hidden
                style={{ ...ellipsis, gridArea: "1 / 1", visibility: "hidden", fontWeight: 700 }}
              >
                {slice.label}
              </span>
            </span>
          </button>
        ))}
      </div>
      )}
    </div>
  );
}
