import { useEffect, useState } from "react";
import type { StyleSpecification } from "maplibre-gl";

/** Plain CARTO Positron: the base for the VELO default basemap. */
export const POSITRON_STYLE_URL =
  "https://basemaps.cartocdn.com/gl/positron-gl-style/style.json";

/**
 * VELO brand colours for the default basemap.
 */
const BRAND = {
  land: "rgb(242, 247, 246)",
  water: "hsl(209, 44%, 90%)",
  waterway: "hsl(208, 44%, 71%)",
  landuse: "rgb(221, 229, 227)",
  building: "rgb(216, 226, 226)",
  admin0: "hsl(160, 15%, 66%)",
  admin1: "hsl(160, 20%, 66%)",
  settlementMajor: "hsl(160, 34%, 35%)",
  settlementMinor: "hsl(160, 34%, 40%)",
  roadLabel: "rgb(88, 143, 132)",
  poiLabel: "hsl(220, 1%, 32%)",
  countryLabel: "hsl(220, 1%, 55%)",
  stateLabel: "hsl(220, 1%, 20%)",
} as const;

const SETTLEMENT_MAJOR_RANKS = ["r0", "r1", "r2", "r3", "r4", "r5"] as const;

type PaintProps = Record<string, unknown>;

/** Recolour a CARTO Positron style with the VELO brand colours (mutates and returns it). */
export function applyVeloBrandStyle(
  style: StyleSpecification,
): StyleSpecification {
  for (const layer of style.layers ?? []) {
    const layerId = (layer.id ?? "").toLowerCase();
    const paint = ((layer as { paint?: PaintProps }).paint ?? {}) as PaintProps;

    if (layerId === "background") {
      paint["background-color"] = BRAND.land;
    }

    if (layerId.includes("pedestrian") || layerId.includes("path")) {
      if ("line-color" in paint) paint["line-color"] = BRAND.land;
      if ("fill-color" in paint) paint["fill-color"] = BRAND.land;
    }

    if (
      layerId.includes("landcover") ||
      layerId.includes("park") ||
      layerId.includes("landuse") ||
      layerId.includes("residential")
    ) {
      if ("fill-color" in paint) {
        paint["fill-color"] = layerId.includes("residential")
          ? {
              stops: [
                [14, BRAND.landuse],
                [16, BRAND.land],
              ],
            }
          : BRAND.landuse;
      }
    }

    if (layerId.includes("building")) {
      if ("fill-color" in paint) paint["fill-color"] = BRAND.building;
      if ("fill-outline-color" in paint) {
        paint["fill-outline-color"] = "rgba(178, 197, 191, 0.8)";
      }
    }

    if (layerId === "water") {
      paint["fill-color"] = BRAND.water;
    }
    if (layerId === "waterway") {
      paint["line-color"] = BRAND.waterway;
    }

    if (layerId.includes("boundary") && "line-color" in paint) {
      if (layerId.includes("country")) {
        paint["line-color"] = BRAND.admin0;
        paint["line-opacity"] = {
          stops: [
            [2, 0.8],
            [5, 0.4],
          ],
        };
      } else if (
        layerId.includes("_state_bg") ||
        layerId.includes("_boundary_bg")
      ) {
        paint["line-opacity"] = 0;
      } else {
        paint["line-color"] = BRAND.admin1;
        paint["line-opacity"] = 0.4;
      }
    }

    if ("text-color" in paint) {
      if (layerId.includes("place") || layerId.includes("label")) {
        if (layerId.includes("country")) {
          paint["text-color"] = BRAND.countryLabel;
          paint["text-halo-color"] = "#ffffff";
          paint["text-halo-width"] = 2;
        } else if (layerId.includes("state")) {
          paint["text-color"] = BRAND.stateLabel;
          paint["text-opacity"] = 0;
        } else if (layerId.includes("continent")) {
          paint["text-color"] = BRAND.countryLabel;
          paint["text-halo-color"] = "rgba(255, 255, 255, 0.5)";
          paint["text-halo-width"] = 2;
        } else if (layerId.includes("city") || layerId.includes("town")) {
          paint["text-color"] = SETTLEMENT_MAJOR_RANKS.some((rank) =>
            layerId.includes(rank),
          )
            ? BRAND.settlementMajor
            : BRAND.settlementMinor;
        }
      }

      if (layerId.includes("poi")) {
        paint["text-color"] = BRAND.poiLabel;
      }
      if (layerId.includes("roadname") || layerId.includes("transport_label")) {
        paint["text-color"] = BRAND.roadLabel;
      }
    }

    (layer as { paint?: PaintProps }).paint = paint;
  }

  return style;
}

let cached: StyleSpecification | undefined;
let inflight: Promise<StyleSpecification | string> | null = null;

/** Fetch Positron and recolour it. Falls back to the plain Positron URL if the fetch fails. */
async function loadVeloBasemap(): Promise<StyleSpecification | string> {
  if (cached) return cached;
  if (!inflight) {
    inflight = (async () => {
      try {
        const response = await fetch(POSITRON_STYLE_URL);
        if (!response.ok) throw new Error(`status ${response.status}`);
        cached = applyVeloBrandStyle((await response.json()) as StyleSpecification);
        return cached;
      } catch {
        return POSITRON_STYLE_URL;
      } finally {
        inflight = null;
      }
    })();
  }
  return inflight;
}

/**
 * The VELO default basemap: `null` while it loads, then the recoloured style
 * (or the plain Positron URL if it could not be fetched). Pass `enabled: false`
 * to skip the fetch when another style is used.
 */
export function useVeloBasemap(
  enabled = true,
): StyleSpecification | string | null {
  const [style, setStyle] = useState<StyleSpecification | string | null>(
    cached ?? null,
  );
  useEffect(() => {
    if (!enabled || style) return;
    let live = true;
    loadVeloBasemap().then((next) => {
      if (live) setStyle(next);
    });
    return () => {
      live = false;
    };
  }, [enabled, style]);
  return style;
}
