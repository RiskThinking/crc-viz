import { chartAriaProps, describeChart } from "../shared/accessibility";
import { bisector } from "d3-array";
import { color as parseColor } from "d3-color";
import { scaleLinear } from "d3-scale";
import { area, line } from "d3-shape";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import { densityCurve, type DensityPoint } from "../density-area-chart/density";
import {
  AXIS_BORDER_COLOUR,
  type ChartFontSizes,
  type ChartTooltipStyle,
  DEFAULT_CURVE_COLORS,
  DEFAULT_FONT_SIZES,
  type DistributionSeries,
  FONT_FAMILY,
  GRID_COLOUR,
  GRID_DASH,
  distributionLegendLabel,
  finiteValues,
  withUnit,
  formatValue,
  renderChartTooltip,
} from "../shared";

export type RidgelineChartProps = {
  /** Text alternative for screen readers. Default: a summary of the chart kind, axes and series names. */
  ariaLabel?: string;
  /** One ridge per series, top to bottom, each a density estimated from its raw `values`. */
  series: DistributionSeries[];
  /** Appended to percentile values in the row labels and the baseline label, e.g. "m" or "days". */
  unit?: string;
  /** A black line down the whole chart, shown unless it coincides with a percentile. */
  baseline?: number;
  /** Title of the value (x) axis, e.g. "Rainfall (mm)". */
  xTitle?: string;
  /**
   * How far a ridge's peak rises into the row above, as a share of the row
   * spacing: 0 keeps ridges apart, 1 lets a peak reach the row above's
   * baseline. Default 0.6.
   */
  overlap?: number;
  /** Text sizes in px. Defaults: tick 13, title 14, legend 14 (used for the row labels). */
  fontSizes?: ChartFontSizes;
  /** Show a tooltip with each ridge's density at the hovered x. Default true. */
  showTooltip?: boolean;
  /** Tooltip theme, as on the map tooltip. Default "dark". */
  uiStyle?: ChartTooltipStyle;
};

const MARGIN_TOP = 12;
const X_TICKS = new Intl.NumberFormat(undefined, { notation: "compact", maximumFractionDigits: 3 });
const GROW_MS = 700;
const STAGGER_MS = 80;
const REDUCED_MOTION = () =>
  typeof window !== "undefined" &&
  Boolean(window.matchMedia?.("(prefers-reduced-motion: reduce)").matches);
const bisectX = bisector((p: DensityPoint) => p.x).center;

function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T | null>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const observer = new ResizeObserver(([entry]) => {
      const { width, height } = entry.contentRect;
      setSize((prev) => (prev.width === width && prev.height === height ? prev : { width, height }));
    });
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return [ref, size] as const;
}

let measureContext: CanvasRenderingContext2D | null | undefined;
function textWidth(text: string, fontSize: number): number {
  if (measureContext === undefined) {
    measureContext =
      typeof document !== "undefined" ? document.createElement("canvas").getContext("2d") : null;
  }
  if (!measureContext) return text.length * fontSize * 0.6;
  measureContext.font = `400 ${fontSize}px ${FONT_FAMILY}`;
  return measureContext.measureText(text).width;
}

function truncate(text: string, maxWidth: number, fontSize: number): string {
  if (textWidth(text, fontSize) <= maxWidth) return text;
  let end = text.length;
  while (end > 1 && textWidth(`${text.slice(0, end)}…`, fontSize) > maxWidth) end--;
  return `${text.slice(0, end)}…`;
}

type Hover = { row: number; x: number; y: number; pointer: { x: number; y: number } };

/**
 * Ridgeline of kernel density estimates: one stacked, overlapping density per
 * series on a shared x axis. Takes the same data as `DensityAreaChart`.
 */
export function RidgelineChart({
  series,
  unit,
  baseline,
  xTitle: xTitleProp,
  overlap = 0.6,
  fontSizes,
  showTooltip = true,
  uiStyle = "dark",
  ariaLabel,
}: RidgelineChartProps) {
  // The value axis always carries the unit, unless the title already does.
  const xTitle = withUnit(xTitleProp, unit);
  const [containerRef, { width, height }] = useElementSize<HTMLDivElement>();
  const [hoverState, setHover] = useState<Hover | null>(null);
  const gradientId = useId();

  const tickSize = fontSizes?.tick ?? DEFAULT_FONT_SIZES.tick;
  const titleSize = fontSizes?.title ?? DEFAULT_FONT_SIZES.title;
  const labelSize = fontSizes?.legend ?? DEFAULT_FONT_SIZES.legend;

  const rows = useMemo(
    () =>
      series.map((s, index) => {
        const finite = finiteValues(s.values);
        const empty = finite.length === 0;
        return {
          id: s.id,
          label: distributionLegendLabel(s, unit, !empty),
          colour: s.color ?? DEFAULT_CURVE_COLORS[index % DEFAULT_CURVE_COLORS.length],
          percentile: s.percentile,
          empty,
          curve: empty ? [] : densityCurve(finite),
        };
      }),
    [series, unit],
  );

  // A pointer parked on an old row must not outlive the data it pointed at:
  // clear it when the rows change, and never index past the current rows.
  useEffect(() => setHover(null), [rows]);
  const hover = hoverState && rows[hoverState.row] ? hoverState : null;

  const layout = useMemo(() => {
    if (width === 0 || height === 0 || rows.length === 0) return null;
    const labelWidth = Math.min(
      Math.max(...rows.map((r) => textWidth(r.label, labelSize))),
      width * 0.4, // row labels take at most 40% of the width
    );
    const left = Math.ceil(labelWidth) + 14;
    const bottom = 8 + tickSize + 6 + (xTitle ? titleSize + 10 : 0);
    const innerWidth = Math.max(0, width - left - 24); // 24px right margin
    const innerHeight = Math.max(0, height - MARGIN_TOP - bottom);

    // Each curve is already sorted by x ascending, so its endpoints give the range
    // without allocating a flattened array or spreading it into Math.min/Math.max.
    let minX = Infinity;
    let maxX = -Infinity;
    for (const r of rows) {
      if (r.curve.length === 0) continue;
      const first = r.curve[0].x;
      const last = r.curve[r.curve.length - 1].x;
      if (first < minX) minX = first;
      if (last > maxX) maxX = last;
    }
    const domain: [number, number] = minX <= maxX ? [minX, maxX] : [0, 1];
    const x = scaleLinear().domain(domain).range([0, innerWidth]);

    // The top ridge's peak reaches the top edge; the last baseline is the axis.
    const peak = 1 + Math.max(0, overlap);
    const step = innerHeight / (rows.length - 1 + peak);
    const ridgeHeight = step * peak;
    const y = scaleLinear().domain([0, 100]).range([0, -ridgeHeight]);
    const baselines = rows.map((_, i) => ridgeHeight + i * step);
    const truncatedLabels = rows.map((r) => truncate(r.label, labelWidth, labelSize));
    return {
      left,
      bottom,
      innerWidth,
      innerHeight,
      x,
      y,
      step,
      ridgeHeight,
      baselines,
      labelWidth,
      truncatedLabels,
    };
  }, [width, height, rows, overlap, labelSize, tickSize, titleSize, xTitle]);

  const onMove = (event: React.MouseEvent<SVGSVGElement>) => {
    if (!showTooltip || !layout) return;
    const box = event.currentTarget.getBoundingClientRect();
    const px = event.clientX - box.left;
    const py = event.clientY - box.top;
    const lx = px - layout.left;
    const ly = py - MARGIN_TOP;
    if (lx < 0 || lx > layout.innerWidth || ly < 0 || ly > layout.innerHeight) {
      setHover(null);
      return;
    }
    // The first row whose baseline is at or below the pointer.
    const row = Math.min(
      rows.length - 1,
      Math.max(0, Math.ceil((ly - layout.ridgeHeight) / layout.step)),
    );
    const target = rows[row];
    if (!target || target.curve.length === 0) {
      setHover(null);
      return;
    }
    const value = layout.x.invert(lx);
    const point = target.curve[bisectX(target.curve, value)];
    const step = (target.curve[1]?.x ?? point.x) - target.curve[0].x;
    if (Math.abs(point.x - value) > Math.max(step, 0) * 1.5) {
      setHover(null);
      return;
    }
    setHover({ row, x: point.x, y: point.y, pointer: { x: px, y: py } });
  };

  // Path strings depend only on the layout, so hovering (which re-renders the
  // chart on every mouse move) does not rebuild them.
  const paths = useMemo(() => {
    if (!layout) return null;
    const { x, y } = layout;
    const areaGen = area<DensityPoint>().x((p) => x(p.x)).y0(0).y1((p) => y(p.y));
    const lineGen = line<DensityPoint>().x((p) => x(p.x)).y((p) => y(p.y));
    return rows.map((r) => ({
      area: r.empty ? "" : (areaGen(r.curve) ?? ""),
      line: r.empty ? "" : (lineGen(r.curve) ?? ""),
    }));
  }, [layout, rows]);

  // Grow the ridges in once, on first render. Later data or size changes
  // redraw without animating, and reduced-motion users get no animation.
  const [entered, setEntered] = useState(REDUCED_MOTION());
  const ready = layout !== null;
  useEffect(() => {
    if (!ready || entered) return;
    const frame = requestAnimationFrame(() => setEntered(true));
    return () => cancelAnimationFrame(frame);
  }, [ready, entered]);

  // The same tooltip as the Chart.js charts, drawn into the container.
  useEffect(() => {
    const host = containerRef.current;
    if (!host) return;
    renderChartTooltip({
      host,
      uiStyle,
      unit: "%",
      valueDecimals: 1,
      bounds: { width, height },
      content:
        showTooltip && hover
          ? {
              title: `${xTitle ? `${xTitle}: ` : ""}${formatValue(hover.x)}`,
              anchor: hover.pointer,
              rows: [
                {
                  label: rows[hover.row].label,
                  value: hover.y,
                  color: rows[hover.row].colour,
                  swatch: "square",
                },
              ],
            }
          : null,
    });
  }, [hover, showTooltip, uiStyle, xTitle, rows, width, height, containerRef]);

  const ticks = layout ? layout.x.ticks(Math.max(2, Math.floor(layout.innerWidth / 90))) : [];

  return (
    <div ref={containerRef} style={{ position: "relative", width: "100%", height: "100%" }}>
      {layout && paths && (
        <svg
          width={width}
          height={height}
          style={{ display: "block", fontFamily: FONT_FAMILY }}
          onMouseMove={onMove}
          onMouseLeave={() => setHover(null)}
          {...chartAriaProps(
            ariaLabel ??
              describeChart({ kind: "Ridgeline chart", subject: xTitle, items: series.map((s) => s.label), noun: ["row", "rows"] }),
          )}
        >
          <defs>
            {rows.map((r, i) => (
              <linearGradient
                key={r.id}
                id={`${gradientId}-${i}`}
                gradientUnits="userSpaceOnUse"
                x1={0}
                x2={0}
                y1={-layout.ridgeHeight}
                y2={0}
              >
                {/* Opaque at the peak, fading to ~7% (0x12) at the baseline, as on the density area chart. */}
                <stop offset="0" stopColor={r.colour} />
                <stop
                  offset="1"
                  stopColor={parseColor(r.colour)?.copy({ opacity: 0x12 / 255 }).formatRgb() ?? r.colour}
                />
              </linearGradient>
            ))}
            {/* Clips marks horizontally to the plot; the height is unbounded so
                it works in every row's translated space. */}
            <clipPath id={`${gradientId}-plot`}>
              <rect x={0} y={-10000} width={layout.innerWidth} height={20000} />
            </clipPath>
          </defs>

          <g transform={`translate(${layout.left},${MARGIN_TOP})`}>
            {/* Row baselines, dashed like the other charts' gridlines. */}
            {layout.baselines.slice(0, -1).map((b, i) => (
              <line
                key={rows[i].id}
                x1={0}
                x2={layout.innerWidth}
                y1={b}
                y2={b}
                stroke={GRID_COLOUR}
                strokeDasharray={GRID_DASH.join(" ")}
              />
            ))}

            {/* Ridges, top first so each lower ridge overlaps the one above. */}
            {rows.map((r, i) => (
              <g key={r.id} transform={`translate(0,${layout.baselines[i]})`}>
                {!r.empty && (
                  // Scaled about the row's baseline, staggered down the rows.
                  <g
                    style={{
                      transform: entered ? "scaleY(1)" : "scaleY(0)",
                      transformOrigin: "0 0",
                      transition: `transform ${GROW_MS}ms ease-out ${i * STAGGER_MS}ms`,
                    }}
                  >
                    <path d={paths[i].area} fill={`url(#${gradientId}-${i})`} />
                    <path
                      d={paths[i].line}
                      fill="none"
                      stroke={r.colour}
                      strokeWidth={2}
                      strokeLinejoin="round"
                    />
                    {r.percentile !== undefined && Number.isFinite(r.percentile) && (
                      <line
                        clipPath={`url(#${gradientId}-plot)`}
                        x1={layout.x(r.percentile)}
                        x2={layout.x(r.percentile)}
                        y1={0}
                        y2={-layout.ridgeHeight}
                        stroke={r.colour}
                        strokeWidth={2}
                      />
                    )}
                  </g>
                )}
                <text
                  x={-12}
                  y={-4}
                  textAnchor="end"
                  fontSize={labelSize}
                  fill={r.empty ? "#9e9fa2" : "#000"}
                  fontWeight={400}
                >
                  {layout.truncatedLabels[i]}
                  <title>{r.label}</title>
                </text>
              </g>
            ))}

            {/* Baseline across every ridge, labelled along the line like Highcharts plot lines. */}
            {baseline !== undefined && Number.isFinite(baseline) && !rows.some((r) => r.percentile === baseline) && (
              <g clipPath={`url(#${gradientId}-plot)`}>
              <g
                transform={`translate(${layout.x(baseline)},0)`}
                style={{
                  opacity: entered ? 1 : 0,
                  transition: `opacity ${GROW_MS}ms ease-out ${rows.length * STAGGER_MS}ms`,
                }}
              >
                <line y1={0} y2={layout.innerHeight} stroke="#000" strokeWidth={2} />
                <text
                  // Rotated 90°, descenders (g, y, p) point at the line, so the baseline
                  // sits 1px (half the line width) + 1.5px clearance + the descender
                  // depth (about 0.22em) away from the line.
                  transform={`translate(${1 + 1.5 + 0.22 * tickSize},6) rotate(90)`}
                  fontSize={tickSize}
                  fill="#000"
                  stroke="rgba(255,255,255,0.8)"
                  strokeWidth={1.5}
                  paintOrder="stroke"
                  strokeLinejoin="round"
                >
                  {`Baseline: ${baseline}${unit ? ` ${unit}` : ""}`}
                </text>
              </g>
              </g>
            )}

            {/* Hover guide on the hovered ridge. */}
            {hover && (
              <g transform={`translate(${layout.x(hover.x)},${layout.baselines[hover.row]})`}>
                <line y1={0} y2={-layout.ridgeHeight} stroke={rows[hover.row].colour} strokeOpacity={0.5} />
                <circle cy={layout.y(hover.y)} r={4} fill={rows[hover.row].colour} stroke="#fff" strokeWidth={1.5} />
              </g>
            )}

            {/* Bottom axis. */}
            <g transform={`translate(0,${layout.innerHeight})`}>
              <line x1={0} x2={layout.innerWidth} stroke={AXIS_BORDER_COLOUR} />
              {ticks.map((t) => (
                <text
                  key={t}
                  x={layout.x(t)}
                  y={8 + tickSize}
                  textAnchor="middle"
                  fontSize={tickSize}
                  fontWeight={300}
                  fill="#000"
                >
                  {X_TICKS.format(t)}
                </text>
              ))}
              {xTitle && (
                <text
                  x={layout.innerWidth / 2}
                  y={8 + tickSize + 6 + titleSize}
                  textAnchor="middle"
                  fontSize={titleSize}
                  fontWeight={400}
                  fill="#000"
                >
                  {xTitle}
                </text>
              )}
            </g>
          </g>
        </svg>
      )}
    </div>
  );
}
