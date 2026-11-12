import { VectorTile } from "@mapbox/vector-tile";
import { PbfReader } from "pbf";
import { PMTiles } from "pmtiles";
import { defaultVisStyle } from "../crc-map/crc-defaults";
import {
  H3_FIELD,
  confidenceStyle,
  defaultsFor,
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
  const rad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(rad) + 1 / Math.cos(rad)) / Math.PI) / 2) * n,
  );
  return {
    x: Math.min(n - 1, Math.max(0, x)),
    y: Math.min(n - 1, Math.max(0, y)),
  };
}

/** Geometry kind per layer id, sampled from one tile near the archive centre. */
async function sampleGeometry(
  archive: PMTiles,
): Promise<Map<string, MapLayerKind>> {
  const kinds = new Map<string, MapLayerKind>();
  const header = await archive.getHeader();
  const zooms = [header.minZoom, Math.min(header.maxZoom, header.minZoom + 2)];
  for (const z of zooms) {
    const { x, y } = lonLatToTile(header.centerLon, header.centerLat, z);
    const tile = await archive.getZxy(z, x, y);
    if (!tile) continue;
    const vt = new VectorTile(
      new PbfReader(await gunzip(new Uint8Array(tile.data))),
    );
    for (const [id, layer] of Object.entries(vt.layers)) {
      if (kinds.has(id) || layer.length === 0) continue;
      const type = layer.feature(0).type; // 1 point, 2 line, 3 polygon
      kinds.set(id, type === 1 ? "point" : type === 2 ? "line" : "polygon");
    }
    if (kinds.size) break;
  }
  return kinds;
}

/**
 * Highest zoom at which each layer actually has features in the tile at the
 * archive centre. TileJSON often declares the archive-wide max zoom for every
 * layer even when a layer (e.g. province polygons) stops at a coarser zoom;
 * past that zoom the layer must be overzoomed rather than requested.
 */
async function sampleMaxZoom(
  archive: PMTiles,
  header: {
    minZoom: number;
    maxZoom: number;
    centerLon: number;
    centerLat: number;
  },
): Promise<Map<string, number>> {
  const found = new Map<string, number>();
  for (
    let z = Math.floor(header.maxZoom);
    z >= Math.ceil(header.minZoom);
    z--
  ) {
    const { x, y } = lonLatToTile(header.centerLon, header.centerLat, z);
    const tile = await archive.getZxy(z, x, y);
    if (!tile) continue;
    const vt = new VectorTile(
      new PbfReader(await gunzip(new Uint8Array(tile.data))),
    );
    for (const [id, layer] of Object.entries(vt.layers)) {
      if (layer.length > 0 && !found.has(id)) found.set(id, z);
    }
  }
  return found;
}

/**
 * Mean bounding-box area (tile units) of each given layer's features in the
 * archive-centre tile at zoom `z`. Layers are compared at one zoom, so a larger
 * value means larger features (provinces > hexagons > buildings).
 */
async function sampleFeatureAreas(
  archive: PMTiles,
  header: { centerLon: number; centerLat: number },
  z: number,
  ids: Set<string>,
): Promise<Map<string, number>> {
  const areas = new Map<string, number>();
  const { x, y } = lonLatToTile(header.centerLon, header.centerLat, z);
  const tile = await archive.getZxy(z, x, y);
  if (!tile) return areas;
  const vt = new VectorTile(
    new PbfReader(await gunzip(new Uint8Array(tile.data))),
  );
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

/** What the component computes when a field (or the whole `layers` prop) is unset. */
export async function archiveToLayers(
  source: string,
  crcData = true,
): Promise<MapLayer[]> {
  const url = source.replace(/^pmtiles:\/\//, "");
  const archive = new PMTiles(url);
  const meta = (await archive.getMetadata()) as {
    vector_layers?: VectorLayerMeta[];
  };
  const geometry = await sampleGeometry(archive).catch(() => new Map());
  const sampledMaxZoom = await sampleMaxZoom(
    archive,
    await archive.getHeader(),
  ).catch(() => new Map<string, number>());
  const header = await archive.getHeader();
  const layers = (meta.vector_layers ?? []).map((vl) => {
    const fields = vl.fields ?? {};
    const sampled: MapLayerKind = geometry.get(vl.id) ?? "polygon";
    const kind: MapLayerKind =
      sampled === "polygon" && Object.keys(fields).some((f) => H3_FIELD.test(f))
        ? "h3"
        : sampled;
    const base = defaultVisStyle(fields, isIdKey, crcData);
    return {
      id: vl.id,
      kind,
      fields,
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
      ...(base.visKey ? base : confidenceStyle(fields, kind)),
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
      archive,
      header,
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
  const h = await new PMTiles(source.replace(/^pmtiles:\/\//, "")).getHeader();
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
