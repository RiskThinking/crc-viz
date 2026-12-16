import type { Feature, FeatureCollection, Geometry } from "geojson";
import { defaultVisStyle } from "./crc-defaults";
import { H3_FIELD, defaultsFor, fallbackStyle, isIdKey } from "./layers";
import { type H3Polygon, h3PolygonWith, loadH3 } from "./h3";
import type { MapLayer, MapLayerKind } from "./types";

/** Property stamped on every feature of a GeoJSON source to name its layer. */
export const LAYER_PROP = "__layer";

export type Bounds = [number, number, number, number];
export type MapDataSource = string | File | object;
export type MapDataFormat = "pmtiles" | "geojson" | "json";

const LAT_KEY = /^(lat|latitude|y)$/i;
const LON_KEY = /^(lon|lng|long|longitude|x)$/i;
const RECORD_LISTS = ["features", "data", "records", "rows", "items"];

/** Explicit `format`, else guessed from the file name / URL / value. */
export function detectFormat(
  source: MapDataSource,
  format?: MapDataFormat,
): "pmtiles" | "data" {
  if (format) return format === "pmtiles" ? "pmtiles" : "data";
  const name =
    source instanceof File
      ? source.name
      : typeof source === "string"
        ? source.split(/[?#]/)[0]
        : null;
  if (name === null) return "data";
  if (/\.(geo)?json$/i.test(name)) return "data";
  return "pmtiles"; // .pmtiles, pmtiles://, or an extensionless blob URL
}

/** Fetch / read the source as parsed JSON (objects pass straight through). */
export async function readJson(
  source: MapDataSource,
  signal?: AbortSignal,
): Promise<unknown> {
  if (source instanceof File) return JSON.parse(await source.text());
  if (typeof source === "string") {
    const res = await fetch(source, signal ? { signal } : undefined);
    if (!res.ok) throw new Error(`${res.status} ${res.statusText}`);
    return res.json();
  }
  return source;
}

function findKey(
  props: Record<string, unknown>,
  re: RegExp,
): string | undefined {
  return Object.keys(props).find((k) => re.test(k));
}

/** A feature with geometry, built from its H3 index or lat/lon when it has none. */
function withGeometry(f: Feature, polygonFor: PolygonFor): Feature | null {
  if (f.geometry) return f;
  const props = (f.properties ?? {}) as Record<string, unknown>;
  const h3Key = findKey(props, H3_FIELD);
  const polygon = h3Key ? polygonFor(props[h3Key]) : null;
  if (polygon) return { ...f, geometry: polygon };
  const latKey = findKey(props, LAT_KEY);
  const lonKey = findKey(props, LON_KEY);
  const lat = latKey ? Number(props[latKey]) : Number.NaN;
  const lon = lonKey ? Number(props[lonKey]) : Number.NaN;
  if (Number.isFinite(lat) && Number.isFinite(lon)) {
    return { ...f, geometry: { type: "Point", coordinates: [lon, lat] } };
  }
  return null;
}

/** Builds the polygon of an H3 index; null when it has none. */
export type PolygonFor = (raw: unknown) => H3Polygon | null;

/**
 * Normalise GeoJSON (FeatureCollection, Feature, or bare geometry) or plain
 * JSON records (an array, or an object holding one under `data`, `records`,
 * `rows` or `items`) to a FeatureCollection. Records and features without
 * geometry are placed by their H3 index or lat/lon fields; others are dropped.
 */
export function toFeatureCollectionWith(input: unknown, polygonFor: PolygonFor): FeatureCollection {
  let list: unknown[];
  const obj = input as Record<string, unknown> | null;
  if (Array.isArray(input)) list = input;
  else if (obj && typeof obj === "object") {
    const t = obj.type;
    if (t === "FeatureCollection" && Array.isArray(obj.features))
      list = obj.features;
    else if (t === "Feature") list = [obj];
    else if (typeof t === "string" && "coordinates" in obj) {
      list = [{ type: "Feature", properties: {}, geometry: obj }];
    } else {
      const key = RECORD_LISTS.find((k) => Array.isArray(obj[k]));
      if (!key)
        throw new Error(
          "Unrecognised data: expected GeoJSON or a list of records",
        );
      list = obj[key] as unknown[];
    }
  } else
    throw new Error("Unrecognised data: expected GeoJSON or a list of records");

  const features: Feature[] = [];
  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const rec = item as Record<string, unknown>;
    const feature: Feature =
      rec.type === "Feature"
        ? (rec as unknown as Feature)
        : {
            type: "Feature",
            properties: rec,
            geometry: (rec.geometry as Geometry) ?? null,
          };
    const placed = withGeometry(feature, polygonFor);
    if (placed) features.push(placed);
  }
  return { type: "FeatureCollection", features };
}

/**
 * `toFeatureCollectionWith`, importing h3-js only when a record has an H3 index and no geometry,
 * so data without H3 indices never loads it.
 */
export async function toFeatureCollectionLazy(input: unknown): Promise<FeatureCollection> {
  let needed = false;
  const probe = toFeatureCollectionWith(input, () => {
    needed = true;
    return null;
  });
  if (!needed) return probe;
  const api = await loadH3();
  return toFeatureCollectionWith(input, (raw) => h3PolygonWith(api, raw));
}

/** Count field of pre-aggregated cluster centroids (asset_count, count, ...). */
const COUNT_KEY = /^(point_count|asset_count|cluster_count|count|n_assets)$/i;

const kindOf = (f: Feature): MapLayerKind => {
  const type = f.geometry?.type ?? "";
  if (type.endsWith("Point")) return "point";
  if (type.endsWith("LineString")) return "line";
  const props = (f.properties ?? {}) as Record<string, unknown>;
  return findKey(props, H3_FIELD) ? "h3" : "polygon";
};

const LAYER_ID: Record<MapLayerKind, string> = {
  point: "points",
  line: "lines",
  polygon: "polygons",
  h3: "hexagons",
};

/**
 * Stamp each feature with its layer and describe the layers found, one per
 * geometry kind present. Styling defaults match the PMTiles ones.
 */
export function featuresToLayers(
  fc: FeatureCollection,
  crcData = true,
): { fc: FeatureCollection; layers: MapLayer[] } {
  const fields = new Map<MapLayerKind, Record<string, string>>();
  const features = fc.features.map((f) => {
    const kind = kindOf(f);
    const seen = fields.get(kind) ?? {};
    fields.set(kind, seen);
    for (const [k, v] of Object.entries(f.properties ?? {})) {
      if (!(k in seen) && v !== null && v !== undefined) {
        seen[k] = typeof v === "number" ? "Number" : "String";
      }
    }
    return {
      ...f,
      properties: { ...f.properties, [LAYER_PROP]: LAYER_ID[kind] },
    };
  });
  const layers = [...fields].map(([kind, f]): MapLayer => {
    // A count field is the pin label, never the colour.
    const base = defaultVisStyle(
      Object.fromEntries(
        Object.entries(f).filter(
          ([k]) => !(kind === "point" && COUNT_KEY.test(k)),
        ),
      ),
      isIdKey,
      crcData,
    );
    // Point features that each carry a count are cluster centroids already:
    // draw them as pins labelled with the count.
    const countKey =
      kind === "point"
        ? Object.keys(f).find((k) => COUNT_KEY.test(k) && f[k] === "Number")
        : undefined;
    return {
      id: LAYER_ID[kind],
      kind,
      fields: f,
      ...defaultsFor(kind),
      ...(base.visKey ? base : fallbackStyle(f, kind)),
      ...(countKey
        ? { type: "cluster" as const, countKey, fillOpacity: undefined }
        : {}),
    };
  });
  return { fc: { ...fc, features }, layers };
}

/** `[west, south, east, north]` of every coordinate in the collection, or null. */
export function dataBounds(fc: FeatureCollection): Bounds | null {
  let w = Infinity;
  let s = Infinity;
  let e = -Infinity;
  let n = -Infinity;
  const visit = (c: unknown): void => {
    if (!Array.isArray(c)) return;
    if (typeof c[0] === "number") {
      w = Math.min(w, c[0]);
      e = Math.max(e, c[0]);
      s = Math.min(s, c[1]);
      n = Math.max(n, c[1]);
    } else c.forEach(visit);
  };
  for (const f of fc.features) {
    visit((f.geometry as { coordinates?: unknown } | null)?.coordinates);
  }
  return w <= e && s <= n ? [w, s, e, n] : null;
}
