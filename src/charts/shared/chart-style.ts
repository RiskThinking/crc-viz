// Axis text follows the Velo charts (visual-eyes bar-line.tsx), a little
// smaller (Velo: 12.5 / 15 ticks, 16 titles) because these charts are shorter.
export const FONT_FAMILY = '"Noto Sans", sans-serif';
export const DEFAULT_FONT_SIZES = { tick: 13, title: 14, legend: 14 } as const;
export const TICK_STYLE = { color: "#000" } as const;
export const textFont = (size: number, weight: number) => ({
  family: FONT_FAMILY,
  size,
  style: "normal" as const,
  weight,
});
export const titleStyle = (size: number) => ({
  color: "#000",
  font: textFont(size, 400),
});

// Large y values shorten to 10M, 4K and so on; small ones stay as they are.
export const COMPACT_NUMBER = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
});

export const AXIS_BORDER_COLOUR = "#595a5a";
export const GRID_DASH = [4, 5];
export const GRID_COLOUR = "rgba(89, 90, 90, 0.25)";

export type ChartFontSizes = {
  /** Axis tick labels. Default 13. */
  tick?: number;
  /** Axis titles. Default 14. */
  title?: number;
  /** Legend entries. Default 14. */
  legend?: number;
};

const escapeRegExp = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/**
 * Axis title with its unit: "Title (unit)". A title that already mentions the
 * unit ("Depth (m)", "Share of items in %") is left alone, and without a title
 * the unit alone is shown in brackets. Returns undefined when there is neither.
 */
export function withUnit(title: string | undefined, unit: string | undefined): string | undefined {
  if (!unit) return title;
  if (!title) return `(${unit})`;
  // Words are matched whole, so unit "m" is not found inside "Rainfall".
  const mentioned = /^\w/.test(unit) && /\w$/.test(unit)
    ? new RegExp(`(^|\\W)${escapeRegExp(unit)}(\\W|$)`, "i").test(title)
    : title.includes(unit);
  return mentioned ? title : `${title} (${unit})`;
}
