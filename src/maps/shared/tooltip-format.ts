const formatNumber = (n: number, options?: Intl.NumberFormatOptions): string =>
  new Intl.NumberFormat("en-US", options).format(n);

/** Layer id of the asset hazard fill; tooltips show lat/lon for this layer. */
export const ASSET_LAYER_ID = "pmtiles-asset-hazard-fill";

/** Property on hazard hexes that holds the building count. */
export const BUILDING_COUNT_KEY = "building_count";

const AREA_PROPERTY_KEYS = new Set([
  "impacted_area_m2",
  "area_in_meters",
  "AreaInSquareMeters",
  "area",
]);

function withFormattedUnit(formatted: string, unit: string): string {
  return [formatted, unit].filter(Boolean).join(" ");
}

function formatTooltipDegrees(n: number): string {
  return `${formatNumber(n, {
    minimumFractionDigits: 5,
    maximumFractionDigits: 5,
  })}°`;
}

function asTooltipNumber(v: string | number): number | null {
  const n = typeof v === "number" ? v : Number(v);
  return Number.isFinite(n) ? n : null;
}

export function isTooltipAreaKey(key: string): boolean {
  return AREA_PROPERTY_KEYS.has(key);
}

export function formatTooltipArea(v: string | number): string {
  const n = asTooltipNumber(v);
  return n == null
    ? String(v)
    : withFormattedUnit(formatNumber(Math.round(n)), "m²");
}

export function formatTooltipCoordinate(v: string | number): string {
  const n = asTooltipNumber(v);
  return n == null ? String(v) : formatTooltipDegrees(n);
}
