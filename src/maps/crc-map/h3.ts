// H3 support. h3-js is large, so it is imported on demand (`loadH3`), only for data that has H3
// indices to draw, never up front.

/**
 * H3 cell index (decimal string/number, or 15-char hex) -> hex string, e.g.
 * "87262b70affffff". Vector tiles and JSON decode 64-bit ints as doubles, which
 * drops the low bits; H3 fills the unused digits with 1s, so restore them from
 * the resolution. Returns null when the value is not a valid cell index.
 */
export function h3ToHex(raw: unknown): string | null {
  try {
    let n: bigint;
    if (typeof raw === "string") {
      const s = raw.trim();
      n = /^[0-9a-f]{15}$/i.test(s) ? BigInt(`0x${s}`) : BigInt(s);
    } else if (typeof raw === "number" && Number.isFinite(raw)) {
      n = BigInt(raw);
      if (raw > Number.MAX_SAFE_INTEGER) {
        const res = Number((n >> 52n) & 0xfn);
        n |= (1n << BigInt((15 - res) * 3)) - 1n;
      }
    } else return null;
    if (n <= 0n || ((n >> 59n) & 0xfn) !== 1n) return null; // not a cell index
    return n.toString(16);
  } catch {
    return null;
  }
}

export type H3Polygon = { type: "Polygon"; coordinates: number[][][] };

/** The two h3-js functions a cell polygon needs. */
export type H3Api = {
  cellToBoundary: (cell: string, formatAsGeoJson?: boolean) => number[][];
  isValidCell: (cell: string) => boolean;
};

/**
 * GeoJSON polygon ring for an H3 cell index, or null if the index is invalid.
 * An H3 index needs no coordinates of its own: the cell boundary is derived
 * from the index.
 */
export function h3PolygonWith(api: H3Api, raw: unknown): H3Polygon | null {
  const hex = h3ToHex(raw);
  if (!hex || !api.isValidCell(hex)) return null;
  // GeoJSON format: [lng, lat] pairs, already a closed ring (first == last)
  return { type: "Polygon", coordinates: [api.cellToBoundary(hex, true)] };
}

/** Loads h3-js on first use; the consuming bundler splits it into its own chunk. */
export const loadH3 = (): Promise<H3Api> => import("h3-js");
