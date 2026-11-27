import type { Chart, TooltipModel } from "chart.js";
import {
  TOOLTIP_THEME,
  TOOLTIP_Z_INDEX,
  type TooltipUiStyle,
} from "../../shared";

/** Tooltip theme, as on the map tooltip. */
export type ChartTooltipStyle = TooltipUiStyle;

const ATTR = "data-chart-tooltip";
const OFFSET = 14;

export type TooltipRow = {
  label: string;
  value: number;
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

function getElement(chart: Chart): HTMLDivElement | null {
  const parent = chart.canvas.parentNode as HTMLElement | null;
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
    border: dashed ? `2px dashed ${row.color}` : "none",
  });
}

/** Default placement: beside the anchor, flipped to the side with room, kept inside the chart. */
const placeBeside: TooltipPlacer = (chart, anchor, { width, height }) => {
  const fitsRight = anchor.x + OFFSET + width <= chart.width;
  return {
    left: fitsRight ? anchor.x + OFFSET : Math.max(0, anchor.x - OFFSET - width),
    top: Math.max(0, Math.min(anchor.y - height / 2, chart.height - height)),
  };
};

/**
 * Chart.js `external` tooltip handler styled like the map tooltip, shared by
 * every chart. A chart supplies `describe` (title, rows, anchor) and
 * optionally `place`; this draws the rest.
 */
export function createChartTooltip<TType extends "scatter" | "bar" | "line">({
  uiStyle,
  unit,
  valueDecimals,
  describe,
  place = placeBeside,
}: ChartTooltipOptions<TType>) {
  const theme = TOOLTIP_THEME[uiStyle];
  return ({ chart, tooltip }: { chart: Chart; tooltip: TooltipModel<TType> }) => {
    const node = getElement(chart);
    if (!node) return;
    const content = tooltip.opacity === 0 ? null : describe(chart, tooltip);
    if (!content || content.rows.length === 0) {
      node.style.opacity = "0";
      return;
    }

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
          formatValue(item.value, valueDecimals),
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

    const { width, height } = node.getBoundingClientRect();
    const { left, top } = place(chart, content.anchor, { width, height });
    node.style.left = `${left}px`;
    node.style.top = `${top}px`;
    node.style.opacity = "1";
  };
}
