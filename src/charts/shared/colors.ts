import { scaleLinear } from "d3-scale";
import { COLOUR_SCHEMES } from "../../shared";

export const DEFAULT_CURVE_COLORS = [
  "#2563eb",
  "#dc2626",
  "#16a34a",
  "#d97706",
  "#7c3aed",
  "#0891b2",
  "#db2777",
  "#4b5563",
  "#65a30d",
] as const;

/** One colour per series, sampled along a ramp; undefined when the scheme is unknown. */
export function rampColours(
  colorScheme: string | readonly string[] | undefined,
  count: number,
): string[] | undefined {
  if (!colorScheme || count === 0) return undefined;
  let colours: readonly string[] | undefined;
  if (typeof colorScheme === "string") {
    // Built-in ramps start very pale, which vanishes as a line on white.
    colours = COLOUR_SCHEMES.find((scheme) => scheme.id === colorScheme)?.colors.slice(1);
  } else {
    colours = colorScheme;
  }
  if (!colours?.length) return undefined;
  if (colours.length === 1) return Array(count).fill(colours[0]);
  const ramp = scaleLinear<string>()
    .domain(colours.map((_, i) => i / (colours.length - 1)))
    .range([...colours]);
  return Array.from({ length: count }, (_, i) =>
    ramp(count === 1 ? 1 : i / (count - 1)),
  );
}

export const RAMP_COLOR_SCHEME = "softBlue";
// Up to this many series (e.g. three horizons) are shades of one colour.
export const MAX_RAMP_SERIES = 3;
