import type { Chart, TooltipModel } from "chart.js";
import {
  TOOLTIP_THEME,
  TOOLTIP_Z_INDEX,
  type TooltipUiStyle,
} from "../../shared";

/** Tooltip theme, as on the map tooltip. */
export type ChartTooltipStyle = TooltipUiStyle;

const ATTR = "data-chart-tooltip";
const KEY_ATTR = "data-chart-tooltip-key";
const OFFSET = 14;

export type TooltipRow = {
  label: string;
  value: number;
  /** Shown in place of the formatted value, e.g. "< 1". The unit still follows it. */
  text?: string;
  color: string;
  /** How the series is keyed: a filled square, a dashed square, or a short line. */
  swatch: "square" | "dashed-square" | "line" | "dashed-line";
};

/** What a chart wants shown for the current hover. */
export type TooltipContent = {
  title: string;
  rows: TooltipRow[];
  /** Pixel the tooltip hangs off, relative to the chart. */
  anchor: { x: number; y: number };
};

export type TooltipPlacer = (
  chart: Chart,
  anchor: { x: number; y: number },
  size: { width: number; height: number },
) => { left: number; top: number };

export type ChartTooltipOptions<TType extends "scatter" | "bar" | "line"> = {
  uiStyle: ChartTooltipStyle;
  unit?: string;
  /** Round values down to this many decimals (0 = whole number). */
  valueDecimals?: number;
  /** Reads the hovered items into rows, or returns null to hide the tooltip. */
  describe: (chart: Chart, tooltip: TooltipModel<TType>) => TooltipContent | null;
  /** Where to put the tooltip. Default: beside the anchor, on the side with room. */
  place?: TooltipPlacer;
};

export function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  css: Partial<CSSStyleDeclaration>,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, css);
  if (text !== undefined) node.textContent = text;
  return node;
}

export function formatValue(value: number, decimals?: number): string {
  if (decimals === undefined) {
    return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }
  const factor = 10 ** decimals;
  return (Math.floor(value * factor) / factor).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

function getElement(parent: HTMLElement | null): HTMLDivElement | null {
  if (!parent) return null;
  let node = parent.querySelector<HTMLDivElement>(`[${ATTR}]`);
  if (!node) {
    node = el("div", {
      position: "absolute",
      pointerEvents: "none",
      overflow: "hidden",
      borderRadius: "6px",
      borderStyle: "solid",
      borderWidth: "1px",
      backdropFilter: "blur(12px)",
      fontFamily: "'Noto Sans', sans-serif",
      transition: "opacity 80ms",
      zIndex: String(TOOLTIP_Z_INDEX),
      opacity: "0",
    });
    node.setAttribute(ATTR, "");
    parent.appendChild(node);
  }
  return node;
}

function swatchFor(row: TooltipRow): HTMLSpanElement {
  const dashed = row.swatch === "dashed-square" || row.swatch === "dashed-line";
  if (row.swatch === "line" || row.swatch === "dashed-line") {
    return el("span", {
      width: "14px",
      height: "0",
      flexShrink: "0",
      boxSizing: "border-box",
      borderTop: `2px ${dashed ? "dashed" : "solid"} ${row.color}`,
    });
  }
  return el("span", {
    width: "10px",
    height: "10px",
    flexShrink: "0",
    borderRadius: "3px",
    boxSizing: "border-box",
    background: dashed ? "transparent" : row.color,
    // A mid-grey hairline keeps a dark colour visible on the dark card and a pale one on the light card.
    border: dashed ? `2px dashed ${row.color}` : "0.5px solid #9ca3af",
  });
}

/** Default placement: beside the anchor, flipped to the side with room, kept inside the chart. */
const placeBeside = (
  chart: { width: number; height: number },
  anchor: { x: number; y: number },
  { width, height }: { width: number; height: number },
) => {
  const fitsRight = anchor.x + OFFSET + width <= chart.width;
  return {
    left: fitsRight ? anchor.x + OFFSET : Math.max(0, anchor.x - OFFSET - width),
    top: Math.max(0, Math.min(anchor.y - height / 2, chart.height - height)),
  };
};

function buildTooltip(
  node: HTMLDivElement,
  content: TooltipContent,
  uiStyle: ChartTooltipStyle,
  unit: string | undefined,
  valueDecimals: number | undefined,
) {
  const theme = TOOLTIP_THEME[uiStyle];
  // Few rows read as hero metrics; many shrink like the map's secondary rows.
  const large = content.rows.length <= 2;

  node.replaceChildren();
  Object.assign(node.style, {
    background: theme.shell,
    borderColor: theme.border,
    boxShadow: theme.shadow,
    color: theme.value,
    minWidth: "172px",
    maxWidth: "280px",
  });

  const body = el("div", {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    padding: "14px 16px",
  });
  body.appendChild(
    el(
      "h3",
      {
        margin: "0",
        fontSize: "14px",
        fontWeight: "600",
        lineHeight: "1.25",
        letterSpacing: "-0.01em",
        color: theme.title,
      },
      content.title,
    ),
  );

  const rows = el("div", {
    display: "flex",
    flexDirection: "column",
    gap: "14px",
    borderTop: `1px solid ${theme.rule}`,
    paddingTop: "12px",
  });
  for (const item of content.rows) {
    const row = el("div", { minWidth: "0" });
    const head = el("div", { display: "flex", alignItems: "center", gap: "6px" });
    head.appendChild(swatchFor(item));
    head.appendChild(
      el(
        "p",
        {
          margin: "0",
          fontSize: "9px",
          fontWeight: "700",
          textTransform: "uppercase",
          letterSpacing: "0.08em",
          color: theme.muted,
        },
        item.label,
      ),
    );
    const figure = el("div", {
      display: "flex",
      alignItems: "baseline",
      gap: "6px",
      marginTop: "6px",
    });
    figure.appendChild(
      el(
        "span",
        {
          fontSize: large ? "28px" : "18px",
          fontWeight: "600",
          lineHeight: "1",
          letterSpacing: "-0.01em",
          fontVariantNumeric: "tabular-nums",
          color: theme.value,
        },
        item.text ?? formatValue(item.value, valueDecimals),
      ),
    );
    if (unit) {
      figure.appendChild(
        el(
          "span",
          {
            fontSize: large ? "13px" : "10px",
            fontWeight: large ? "600" : "500",
            color: theme.muted,
          },
          unit,
        ),
      );
    }
    row.append(head, figure);
    rows.appendChild(row);
  }
  body.appendChild(rows);
  node.appendChild(body);
}

export type RenderTooltipOptions = {
  /** Positioned element (position: relative) the tooltip is placed inside. */
  host: HTMLElement;
  uiStyle: ChartTooltipStyle;
  unit?: string;
  /** Round values down to this many decimals (0 = whole number). */
  valueDecimals?: number;
  /** What to show, or null to hide the tooltip. */
  content: TooltipContent | null;
  /** Size of the area the tooltip must stay inside. */
  bounds: { width: number; height: number };
  /** Where to put the tooltip. Default: beside the anchor, on the side with room. */
  place?: (
    anchor: { x: number; y: number },
    size: { width: number; height: number },
  ) => { left: number; top: number };
};

/**
 * Draws the map-styled tooltip into `host`, or hides it. This is the part of
 * the tooltip that does not depend on Chart.js, so charts that are not drawn
 * by Chart.js (e.g. the ridgeline) share the same look.
 */
export function renderChartTooltip({
  host,
  uiStyle,
  unit,
  valueDecimals,
  content,
  bounds,
  place,
}: RenderTooltipOptions) {
  const node = getElement(host);
  if (!node) return;
  if (!content || content.rows.length === 0) {
    node.style.opacity = "0";
    return;
  }
  // Hovering fires this on every pointer move. Rebuild the DOM only when what
  // it shows changes; otherwise just reposition it below.
  const key = JSON.stringify([uiStyle, unit, valueDecimals, content.title, content.rows]);
  if (node.getAttribute(KEY_ATTR) !== key) {
    node.setAttribute(KEY_ATTR, key);
    buildTooltip(node, content, uiStyle, unit, valueDecimals);
  }

  const size = node.getBoundingClientRect();
  const { left, top } = (place ?? ((anchor, s) => placeBeside(bounds, anchor, s)))(content.anchor, {
    width: size.width,
    height: size.height,
  });
  node.style.left = `${left}px`;
  node.style.top = `${top}px`;
  node.style.opacity = "1";
}

/**
 * Chart.js `external` tooltip handler styled like the map tooltip, shared by
 * every Chart.js chart. A chart supplies `describe` (title, rows, anchor) and
 * optionally `place`; `renderChartTooltip` draws the rest.
 */
export function createChartTooltip<TType extends "scatter" | "bar" | "line">({
  uiStyle,
  unit,
  valueDecimals,
  describe,
  place,
}: ChartTooltipOptions<TType>) {
  return ({ chart, tooltip }: { chart: Chart; tooltip: TooltipModel<TType> }) => {
    renderChartTooltip({
      host: chart.canvas.parentNode as HTMLElement,
      uiStyle,
      unit,
      valueDecimals,
      content: tooltip.opacity === 0 ? null : describe(chart, tooltip),
      bounds: chart,
      place: place && ((anchor, size) => place(chart, anchor, size)),
    });
  };
}
