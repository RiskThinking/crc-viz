import { cellToBoundary, isValidCell } from "h3-js";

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

/**
 * GeoJSON polygon ring for an H3 cell index, or null if the index is invalid.
 * An H3 index needs no coordinates of its own: the cell boundary is derived
 * from the index.
 */
export function h3ToPolygon(
  raw: unknown,
): { type: "Polygon"; coordinates: number[][][] } | null {
  const hex = h3ToHex(raw);
  if (!hex || !isValidCell(hex)) return null;
  // GeoJSON format: [lng, lat] pairs, already a closed ring (first == last)
  const ring = cellToBoundary(hex, true);
  return { type: "Polygon", coordinates: [ring] };
}
