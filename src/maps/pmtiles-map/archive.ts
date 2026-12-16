import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import type { PMTiles } from "pmtiles";
import { getArchive } from "./shared-archive";
import { defaultVisStyle } from "../crc-map/crc-defaults";
import {
  H3_FIELD,
  defaultsFor,
  fallbackStyle,
  isIdKey,
} from "../crc-map/layers";
import type { MapLayer, MapLayerKind } from "../crc-map/types";

type VectorLayerMeta = {
  id: string;
  fields?: Record<string, string>;
  minzoom?: number;
  maxzoom?: number;
};

async function gunzip(data: Uint8Array): Promise<Uint8Array> {
  if (data[0] !== 0x1f || data[1] !== 0x8b) return data;
  const stream = new Blob([data as BlobPart])
    .stream()
    .pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

function lonLatToTile(lon: number, lat: number, z: number) {
  const n = 2 ** z;
  const x = Math.floor(((lon + 180) / 360) * n);
  const clampedLat = Math.max(-85.05112878, Math.min(85.05112878, lat));
  const rad = (clampedLat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  );
  return {
    x: Math.min(n - 1, Math.max(0, x)),
    y: Math.min(n - 1, Math.max(0, y)),
  };
}

type Header = {
  minZoom: number;
  maxZoom: number;
  centerLon: number;
  centerLat: number;
};

/**
 * Decoded archive-centre tile per zoom, fetched at most once. The sampling
 * below shares them: before, the same tile was fetched and decoded up to three
 * times, one zoom after another.
 */
function centreTiles(archive: PMTiles, header: Header) {
  const cache = new Map<number, Promise<VectorTile | null>>();
  return (z: number): Promise<VectorTile | null> => {
    let hit = cache.get(z);
    if (!hit) {
      const { x, y } = lonLatToTile(header.centerLon, header.centerLat, z);
      hit = archive
        .getZxy(z, x, y)
        .then(async (tile) =>
          tile
            ? new VectorTile(
                new PbfReader(await gunzip(new Uint8Array(tile.data))),
              )
            : null,
        )
        .catch(() => null);
      cache.set(z, hit);
    }
    return hit;
  };
}

/**
 * Geometry kind and highest populated zoom per layer, from the archive-centre
 * tiles. TileJSON often declares the archive-wide max zoom for every layer even
 * when a layer (e.g. province polygons) stops at a coarser zoom; past that zoom
 * the layer must be overzoomed rather than requested.
 *
 * Walks down from the max zoom and stops once every layer has been seen. High
 * zooms are the small tiles; the coarse ones can be over a megabyte, so they
 * are only fetched for layers that are still missing.
 */
async function sampleLayers(
  tileAt: (z: number) => Promise<VectorTile | null>,
  header: Header,
  expected: string[],
): Promise<{ kinds: Map<string, MapLayerKind>; maxZoom: Map<string, number> }> {
  const kinds = new Map<string, MapLayerKind>();
  const maxZoom = new Map<string, number>();
  for (
    let z = Math.floor(header.maxZoom);
    z >= Math.ceil(header.minZoom);
    z--
  ) {
    const vt = await tileAt(z);
    if (!vt) continue;
    for (const [id, layer] of Object.entries(vt.layers)) {
      if (layer.length === 0 || maxZoom.has(id)) continue;
      maxZoom.set(id, z);
      const type = layer.feature(0).type; // 1 point, 2 line, 3 polygon
      kinds.set(id, type === 1 ? "point" : type === 2 ? "line" : "polygon");
    }
    if (expected.every((id) => maxZoom.has(id))) break;
  }
  return { kinds, maxZoom };
}

/**
 * Mean bounding-box area (tile units) of each given layer's features in the
 * archive-centre tile at zoom `z`. Layers are compared at one zoom, so a larger
 * value means larger features (provinces > hexagons > buildings).
 */
async function sampleFeatureAreas(
  tileAt: (z: number) => Promise<VectorTile | null>,
  z: number,
  ids: Set<string>,
): Promise<Map<string, number>> {
  const areas = new Map<string, number>();
  const vt = await tileAt(z);
  if (!vt) return areas;
  for (const [id, layer] of Object.entries(vt.layers)) {
    if (!ids.has(id) || layer.length === 0) continue;
    const n = Math.min(layer.length, 200);
    let total = 0;
    for (let i = 0; i < n; i++) {
      let w0 = Infinity;
      let h0 = Infinity;
      let w1 = -Infinity;
      let h1 = -Infinity;
      for (const ring of layer.feature(i).loadGeometry()) {
        for (const p of ring) {
          w0 = Math.min(w0, p.x);
          w1 = Math.max(w1, p.x);
          h0 = Math.min(h0, p.y);
          h1 = Math.max(h1, p.y);
        }
      }
      total += Math.max(0, w1 - w0) * Math.max(0, h1 - h0);
    }
    areas.set(id, total / n);
  }
  return areas;
}

/** The archive's file name without extension ("global_frost_days_x"), if the URL has one. */
function fileNameOf(source: string): string | undefined {
  const base = source.split(/[?#]/)[0].split("/").pop() ?? "";
  let decoded = base;
  try {
    decoded = decodeURIComponent(base);
  } catch {
    // keep the raw name
  }
  const name = decoded.replace(/\.pmtiles$/i, "");
  // Blob URLs end in a uuid: no name to read.
  return /\.pmtiles$/i.test(base) && name ? name : undefined;
}

/** What the component computes when a field (or the whole `layers` prop) is unset. */
export async function archiveToLayers(
  source: string,
  crcData = true,
  /** The dropped file's name: a blob URL carries none. */
  sourceName?: string,
): Promise<MapLayer[]> {
  const archive = getArchive(source);
  const [meta, header] = await Promise.all([
    archive.getMetadata() as Promise<{ vector_layers?: VectorLayerMeta[] }>,
    archive.getHeader(),
  ]);
  const tileAt = centreTiles(archive, header);
  const { kinds: geometry, maxZoom: sampledMaxZoom } = await sampleLayers(
    tileAt,
    header,
    (meta.vector_layers ?? []).map((vl) => vl.id),
  ).catch(() => ({
    kinds: new Map<string, MapLayerKind>(),
    maxZoom: new Map<string, number>(),
  }));
  const fileName = sourceName
    ? sourceName.replace(/\.pmtiles$/i, "")
    : fileNameOf(source);
  const layers = (meta.vector_layers ?? []).map((vl) => {
    const fields = vl.fields ?? {};
    const sampled: MapLayerKind = geometry.get(vl.id) ?? "polygon";
    const kind: MapLayerKind =
      sampled === "polygon" && Object.keys(fields).some((f) => H3_FIELD.test(f))
        ? "h3"
        : sampled;
    const base = defaultVisStyle(fields, isIdKey, crcData, [vl.id, fileName]);
    return {
      id: vl.id,
      kind,
      fields,
      nameHints: [vl.id, fileName].filter((h): h is string => !!h),
      // This layer's own tile zoom range (TileJSON), else the archive's.
      minZoom: Number.isFinite(vl.minzoom) ? vl.minzoom : header.minZoom,
      // Area and line layers stop where their tiles do. Points are left at the
      // declared range: they can be absent from the centre tile yet present elsewhere.
      maxZoom:
        kind !== "point" && sampledMaxZoom.has(vl.id)
          ? sampledMaxZoom.get(vl.id)
          : Number.isFinite(vl.maxzoom)
            ? vl.maxzoom
            : header.maxZoom,
      ...defaultsFor(kind),
      ...(base.visKey ? base : fallbackStyle(fields, kind, [vl.id, fileName])),
    } as MapLayer;
  });

  // Area layers (polygon, hexagon) draw largest at the bottom, smallest on top:
  // provinces, then hexagons, then buildings. Needs one zoom where all of them
  // have tiles; otherwise the kind order (polygon, then hexagon) stands.
  const areaLayers = layers.filter(
    (l) => l.kind === "polygon" || l.kind === "h3",
  );
  const zooms = areaLayers.map((l) => sampledMaxZoom.get(l.id));
  if (areaLayers.length > 1 && zooms.every((z) => z !== undefined)) {
    const areas = await sampleFeatureAreas(
      tileAt,
      Math.min(...(zooms as number[])),
      new Set(areaLayers.map((l) => l.id)),
    ).catch(() => new Map<string, number>());
    if (areaLayers.every((l) => areas.has(l.id))) {
      areaLayers
        .sort((a, b) => areas.get(b.id)! - areas.get(a.id)!)
        // Stay below lines (2) and points (3).
        .forEach((l, i) => {
          l.order = i * 0.05;
        });
    }
  }
  return layers;
}

/**
 * Bounds from the archive header as `[west, south, east, north]`, or null when
 * the header has none usable (missing, all zero, or inverted).
 */
export async function archiveBounds(source: string): Promise<{
  bounds: [number, number, number, number];
  maxZoom: number;
} | null> {
  const h = await getArchive(source).getHeader();
  const bounds = [h.minLon, h.minLat, h.maxLon, h.maxLat] as [
    number,
    number,
    number,
    number,
  ];
  const empty =
    h.minLon === 0 && h.maxLon === 0 && h.minLat === 0 && h.maxLat === 0;
  if (
    !bounds.every(Number.isFinite) ||
    empty ||
    h.minLon > h.maxLon ||
    h.minLat > h.maxLat
  ) {
    return null;
  }
  return { bounds, maxZoom: h.maxZoom };
}
