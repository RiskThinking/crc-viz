import { THEME_COLORS } from "../shared/theme";
import { hsl } from "d3-color";
import {
  CLIMATE_RISK_COLOURS,
  POINT_COLOURS,
  firstNumericStyle,
  labelledKey,
  percentRuleFor,
} from "./crc-defaults";
import { fillModeOf } from "./layer-edits";
import type { MapLayer, MapLayerKind, MapLayerStyle } from "./types";

/** Field names read as an H3 cell index. */
export const H3_FIELD = /^(h3(_?(cell|index|id))?|hex_?id|cell_index|hex)(_?\d+)?(_id)?$/i;

/** Property/meta names read as the tooltip's horizon and pathway chips. */
export const HORIZON_KEY = /horizon|year/i;
export const PATHWAY_KEY = /^(pathway|scenario|ssp|rcp)$/i;

/** Default outline of points, circles, polygons and hexagons: a theme gray. */
export const DEFAULT_STROKE = THEME_COLORS["neutrals-mid-gray"];

const NEUTRAL_FILL: Record<MapLayerKind, string> = {
  point: "#3b82f6",
  line: "#2563eb",
  polygon: "#60a5fa",
  h3: "#60a5fa",
};

/** Fields read as a confidence value. */
export const CONFIDENCE_KEY = /confidence/i;

/**
 * Points with a confidence key are drawn with a relative radius and a size
 * legend instead of a colour ramp.
 */
export const usesSizeLegend = (layer: MapLayer): boolean =>
  layer.kind === "point" && !!layer.visKey && CONFIDENCE_KEY.test(layer.visKey);

/** Default size-by style for a point layer: its first numeric confidence field. */
export function confidenceStyle(
  fields: Record<string, string>,
  kind: MapLayerKind,
): MapLayerStyle {
  if (kind !== "point") return {};
  const visKey = Object.entries(fields)
    .filter(
      ([k, t]) => CONFIDENCE_KEY.test(k) && /number|int|float|double/i.test(t),
    )
    .map(([k]) => k)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))[0];
  return visKey ? { visKey, title: labelledKey(visKey) } : {};
}

/** No rule fit: size points by confidence, else colour by the first numeric field. */
export function fallbackStyle(
  fields: Record<string, string>,
  kind: MapLayerKind,
  hints: (string | undefined)[] = [],
): MapLayerStyle {
  const confidence = confidenceStyle(fields, kind);
  return confidence.visKey
    ? confidence
    : firstNumericStyle(fields, isIdKey, hints);
}

/** Darken a #rrggbb colour by `amount` (0–1). Other formats are returned unchanged. */
export function darken(colour: string, amount = 0.3): string {
  const m = /^#([0-9a-f]{6})$/i.exec(colour);
  if (!m) return colour;
  const n = Number.parseInt(m[1], 16);
  const ch = (shift: number) =>
    Math.round(((n >> shift) & 255) * (1 - amount))
      .toString(16)
      .padStart(2, "0");
  return `#${ch(16)}${ch(8)}${ch(0)}`;
}

/** Geometry-based style defaults for one layer. */
export function defaultsFor(kind: MapLayerKind): MapLayerStyle {
  const fillColor = NEUTRAL_FILL[kind];
  return {
    fillColor,
    fillOpacity: kind === "line" ? 1 : 0.7,
    strokeColor: kind === "line" ? fillColor : DEFAULT_STROKE,
    strokeWidth: kind === "line" ? 2 : 1,
    radius: kind === "point" ? 4 : undefined,
    visible: true,
  };
}

/** Smallest distance between two hues, 0–180 degrees. */
const hueGap = (a: number, b: number) => {
  const d = Math.abs(a - b) % 360;
  return d > 180 ? 360 - d : d;
};

/**
 * Give point layers a default fill that contrasts with the colours the
 * polygon, hex and line layers are drawn in: of the candidate point colours,
 * the one whose hue is furthest from every stop of those layers' ramps. With
 * no coloured layer the first candidate stays. Run before `mergeLayers`, so an
 * explicit `fillColor` override still wins.
 */
export function contrastPointColours(layers: MapLayer[]): MapLayer[] {
  const used = layers
    .filter((l) => l.kind !== "point" && l.visible !== false)
    .flatMap((l) => {
      if (l.visKey) {
        return typeof l.colorScheme === "string"
          ? [l.colorScheme]
          : [...(l.colorScheme ?? CLIMATE_RISK_COLOURS)];
      }
      // Lines are drawn with their stroke, not the fill colour.
      return l.kind !== "line" && fillModeOf(l) === "solid" && l.fillColor
        ? [l.fillColor]
        : [];
    })
    .map((c) => hsl(c))
    .filter((c) => c.s > 0.15 && !Number.isNaN(c.h)) // grays have no hue
    .map((c) => c.h);
  if (!used.length) return layers;
  const score = (colour: string) =>
    Math.min(...used.map((h) => hueGap(hsl(colour).h, h)));
  const best = POINT_COLOURS.reduce((a, b) => (score(b) > score(a) ? b : a));
  return layers.map((l) =>
    l.kind === "point"
      ? { ...l, fillColor: best, strokeColor: DEFAULT_STROKE }
      : l,
  );
}

/** Default draw rank: large areas underneath, small marks on top. */
export const KIND_ORDER: Record<MapLayerKind, number> = {
  polygon: 0,
  h3: 1,
  line: 2,
  point: 3,
};

/**
 * Stable sort, bottom layer first. Order of precedence: `layerOrder` (ids,
 * bottom to top; unlisted layers go beneath the listed ones), then each
 * layer's `order`, then the kind rank.
 */
export function sortLayers(
  layers: MapLayer[],
  layerOrder?: string[],
): MapLayer[] {
  const listed = (id: string) => layerOrder?.indexOf(id) ?? -1;
  return layers
    .map((l, i) => ({ l, i }))
    .sort((a, b) => {
      const la = listed(a.l.id);
      const lb = listed(b.l.id);
      if (la >= 0 && lb >= 0) return la - lb;
      if (la >= 0) return 1;
      if (lb >= 0) return -1;
      return (
        (a.l.order ?? KIND_ORDER[a.l.kind]) -
          (b.l.order ?? KIND_ORDER[b.l.kind]) || a.i - b.i
      );
    })
    .map(({ l }) => l);
}

/**
 * True for identifier-like keys (id, ID, Id, OGC_FID, shapeID, geoid10, ...).
 * Matched as words, not substrings, so "confidence" and "width" are not ids.
 */
export function isIdKey(key: string): boolean {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .some((w) => /^(ids?|[a-z]id|[a-z]*geoid)\d*$/.test(w));
}

/** Field-wise merge: an override only replaces the fields it actually sets. */
export function mergeLayers(
  defaults: MapLayer[],
  overrides: ({ id: string } & MapLayerStyle)[] = [],
  crcData = true,
): MapLayer[] {
  return defaults.map((layer) => {
    const o = overrides.find((x) => x.id === layer.id);
    if (!o) return layer;
    const merged: MapLayer = { ...layer };
    for (const [k, v] of Object.entries(o)) {
      if (v !== undefined) (merged as Record<string, unknown>)[k] = v;
    }
    // An explicit fillColor with no visKey asks for a solid fill; without
    // flatFill the paint code would leave the geometry transparent.
    if (
      o.fillColor !== undefined &&
      !merged.visKey &&
      merged.flatFill === undefined
    ) {
      merged.flatFill = true;
    }
    // Cluster pins stay opaque unless the caller sets an opacity.
    if (merged.type === "cluster" && o.fillOpacity === undefined) {
      merged.fillOpacity = undefined;
    }
    // A risk score set as visKey (e.g. `dcr_score`) is a 0–1 fraction, shown as %.
    if (
      crcData &&
      merged.percent === undefined &&
      percentRuleFor(merged.visKey)
    ) {
      merged.percent = true;
    }
    // An id-like visKey is never used to colour: fall back to the flat fill.
    if (merged.visKey && isIdKey(merged.visKey)) {
      merged.visKey = undefined;
      merged.flatFill = true;
    }
    return merged;
  });
}
