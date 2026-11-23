import type { Chart, TooltipModel } from "chart.js";
import {
  TOOLTIP_THEME,
  TOOLTIP_Z_INDEX,
  type TooltipUiStyle,
} from "../shared";

export type CurveTooltipStyle = TooltipUiStyle;

const OFFSET = 12;
const ATTR = "data-curve-tooltip";

export type CurveTooltipOptions = {
  uiStyle: CurveTooltipStyle;
  /** Header text for the hovered x value. */
  title: (x: number) => string;
  unit?: string;
  /** Round values down to this many decimals (0 = whole number). */
  valueDecimals?: number;
};

function el<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  css: Partial<CSSStyleDeclaration>,
  text?: string,
): HTMLElementTagNameMap[K] {
  const node = document.createElement(tag);
  Object.assign(node.style, css);
  if (text !== undefined) node.textContent = text;
  return node;
}

function formatValue(value: number, decimals?: number): string {
  if (decimals === undefined) {
    return value.toLocaleString(undefined, { maximumFractionDigits: 3 });
  }
  const factor = 10 ** decimals;
  return (Math.floor(value * factor) / factor).toLocaleString(undefined, {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  });
}

/** Pixel samples along every visible curve, for overlap tests. */
function curveSamples(chart: Chart): { x: number; y: number }[] {
  const samples: { x: number; y: number }[] = [];
  chart.data.datasets.forEach((_, datasetIndex) => {
    if (!chart.isDatasetVisible(datasetIndex)) return;
    const points = chart.getDatasetMeta(datasetIndex).data;
    for (let i = 0; i < points.length - 1; i++) {
      const a = points[i];
      const b = points[i + 1];
      for (let step = 0; step <= 8; step++) {
        const t = step / 8;
        samples.push({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t });
      }
    }
  });
  return samples;
}

/**
 * Try above, right, below and left of the hovered point, and keep the spot
 * that covers the fewest curve samples (and never the point itself). Each
 * candidate is clamped inside the chart. Ties keep that order.
 */
function placeTooltip(
  chart: Chart,
  px: number,
  py: number,
  width: number,
  height: number,
): { left: number; top: number } {
  const clampX = (x: number) => Math.max(0, Math.min(x, chart.width - width));
  const clampY = (y: number) => Math.max(0, Math.min(y, chart.height - height));
  const candidates = [
    { left: clampX(px - width / 2), top: clampY(py - height - OFFSET) },
    { left: clampX(px + OFFSET), top: clampY(py - height / 2) },
    { left: clampX(px - width / 2), top: clampY(py + OFFSET) },
    { left: clampX(px - width - OFFSET), top: clampY(py - height / 2) },
  ];
  const samples = curveSamples(chart);
  const covers = (c: { left: number; top: number }, x: number, y: number) =>
    x >= c.left - 4 && x <= c.left + width + 4 && y >= c.top - 4 && y <= c.top + height + 4;
  let best = candidates[0];
  let bestScore = Number.POSITIVE_INFINITY;
  for (const candidate of candidates) {
    let score = covers(candidate, px, py) ? 1000 : 0;
    for (const sample of samples) if (covers(candidate, sample.x, sample.y)) score++;
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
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

/** Chart.js `external` tooltip handler styled like the map tooltip. */
export function createCurveTooltip({
  uiStyle,
  title,
  unit,
  valueDecimals,
}: CurveTooltipOptions) {
  const theme = TOOLTIP_THEME[uiStyle];
  return ({ chart, tooltip }: { chart: Chart; tooltip: TooltipModel<"scatter"> }) => {
    const node = getElement(chart);
    if (!node) return;
    if (tooltip.opacity === 0 || tooltip.dataPoints.length === 0) {
      node.style.opacity = "0";
      return;
    }

    const points = tooltip.dataPoints;
    const x = (points[0].raw as { x: number }).x;
    // Few rows read as hero metrics; many shrink like the map's secondary rows.
    const large = points.length <= 2;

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
        title(x),
      ),
    );

    const rows = el("div", {
      display: "flex",
      flexDirection: "column",
      gap: "14px",
      borderTop: `1px solid ${theme.rule}`,
      paddingTop: "12px",
    });
    for (const item of points) {
      const color = String(item.dataset.borderColor ?? "#888");
      const dashed = Array.isArray(item.dataset.borderDash)
        ? item.dataset.borderDash.length > 0
        : false;
      const y = (item.raw as { y: number }).y;

      const row = el("div", { minWidth: "0" });
      const head = el("div", {
        display: "flex",
        alignItems: "center",
        gap: "6px",
      });
      head.appendChild(
        el("span", {
          width: "10px",
          height: "10px",
          flexShrink: "0",
          borderRadius: "3px",
          boxSizing: "border-box",
          background: dashed ? "transparent" : color,
          border: dashed ? `2px dashed ${color}` : "none",
        }),
      );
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
          item.dataset.label ?? "",
        ),
      );
      const value = el("div", {
        display: "flex",
        alignItems: "baseline",
        gap: "6px",
        marginTop: "6px",
      });
      value.appendChild(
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
          formatValue(y, valueDecimals),
        ),
      );
      if (unit) {
        value.appendChild(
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
      row.append(head, value);
      rows.appendChild(row);
    }
    body.appendChild(rows);
    node.appendChild(body);

    const { width, height } = node.getBoundingClientRect();
    const { left, top } = placeTooltip(
      chart,
      tooltip.caretX,
      tooltip.caretY,
      width,
      height,
    );
    node.style.left = `${left}px`;
    node.style.top = `${top}px`;
    node.style.opacity = "1";
  };
}
