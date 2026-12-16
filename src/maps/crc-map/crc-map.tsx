import "maplibre-gl/dist/maplibre-gl.css";
import "./setup-worker";
import type { MapGeoJSONFeature } from "maplibre-gl";
import type { FeatureCollection } from "geojson";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import MapGL, {
  AttributionControl,
  Layer,
  Source,
  type LayerProps,
  type MapRef,
} from "react-map-gl/maplibre";
import { getBaseMapUiStyle, type BaseMapStyle } from "../shared/base-map";
import { POSITRON_STYLE_URL, useVeloBasemap } from "../shared/velo-basemap";
import { forgetArchive, stripScheme } from "../pmtiles-map/shared-archive";
import { MapLoadingBar } from "../shared/map-loading-bar";
import { MapOverlayTooltip } from "../shared/map-overlay-tooltip";
import MapTooltip from "../shared/map-tooltip";
import MapLegend, { legendHighlightValue } from "../shared/legend";
import { SizeLegend } from "../shared/size-legend";
import {
  MAP_OVERLAY_TOOLTIP_ID,
  mapOverlayPanelClass,
} from "../shared/overlay";
import {
  archiveBounds,
  archiveToLayers,
  usePmtilesProtocol,
} from "../pmtiles-map";
import {
  LAYER_PROP,
  dataBounds,
  detectFormat,
  featuresToLayers,
  readJson,
  toFeatureCollectionLazy,
  type Bounds,
} from "./data";
import { addPinImageHandler } from "./cluster-pins";
import { h3ToHex } from "./h3";
import { applyEdit, fillModeOf, type LayerEdits } from "./layer-edits";
import {
  H3_FIELD,
  HORIZON_KEY,
  PATHWAY_KEY,
  contrastPointColours,
  isIdKey,
  mergeLayers,
  sortLayers,
  usesSizeLegend,
} from "./layers";
import {
  buildMapLibreLayers,
  colourAtValue,
  interactiveIds,
  layerColours,
  POINT_RADIUS,
} from "./paint";
import {
  PERCENTILE_KEY,
  TOOLTIP_HIDDEN_KEYS,
  hazardFor,
  hazardIconFor,
  humanise,
  isCountLabel,
  displayUnit,
  fieldUnit,
  labelledKey,
  percentileTitle,
} from "./crc-defaults";
import {
  isEqualInterval,
  legendScaleOf,
  type MapLayer,
  type CRCMapViewProps,
} from "./types";


const NO_EDITS: LayerEdits = {};
/** Dark base map. "Default" is the VELO-branded Positron (see `velo-basemap.ts`), "Light" plain Positron. */
const DARK_STYLE =
  "https://basemaps.cartocdn.com/gl/dark-matter-gl-style/style.json";
/** What the map shows when the base map is switched off in the Layers control. */
const EMPTY_STYLE = { version: 8, sources: {}, layers: [] } as const;
/** Semantics of the known hazard a layer shows, for the legend title's hover text. */
const legendHint = (l: MapLayer) => {
  // The key and layer id first, then the file name (nameHints) when they name no hazard.
  const text = (
    hazardFor(l.semantics, l.visKey, l.id) ??
    l.nameHints
      ?.map((h) => hazardFor(undefined, h))
      .find((h) => h !== undefined)
  )?.semantics?.trim();
  if (!text) return undefined;
  const sentence = text.charAt(0).toUpperCase() + text.slice(1);
  return /[.!?]$/.test(sentence) ? sentence : `${sentence}.`;
};

/** 0–1 fraction -> percentage: 0.123 -> "12.3%". */
export function formatPercent(value: number | string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  return `${Number((n * 100).toFixed(1))}%`;
}
/** 1500 -> "1.5k", 2_000_000 -> "2M"; small values keep up to 2 decimals. */
export function formatCompact(value: number | string): string {
  const n = Number(value);
  if (!Number.isFinite(n)) return String(value);
  const abs = Math.abs(n);
  const trim = (x: number) => String(Number(x.toFixed(1)));
  if (abs >= 1e9) return `${trim(n / 1e9)}B`;
  if (abs >= 1e6) return `${trim(n / 1e6)}M`;
  if (abs >= 1e3) return `${trim(n / 1e3)}k`;
  return String(Number(n.toFixed(2)));
}

/**
 * Legend ramp length by screen width, as in Visual Eyes: 3 intervals up to the
 * `lg` breakpoint (< 1280px), 4 up to `xl` (< 1536px), otherwise 5.
 */
function useLegendInterval(): number {
  const [interval, setInterval] = useState(() => {
    if (typeof window === "undefined") return 5;
    if (typeof window.matchMedia === "function") {
      if (window.matchMedia("(min-width: 1536px)").matches) return 5;
      if (window.matchMedia("(min-width: 1280px)").matches) return 4;
      return 3;
    }
    const w = window.innerWidth;
    return w < 1280 ? 3 : w < 1536 ? 4 : 5;
  });
  useEffect(() => {
    // Media queries report only when a breakpoint is crossed, not on every frame of a resize.
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const lg = window.matchMedia("(min-width: 1280px)");
    const xl = window.matchMedia("(min-width: 1536px)");
    const update = () => setInterval(xl.matches ? 5 : lg.matches ? 4 : 3);
    update();
    lg.addEventListener("change", update);
    xl.addEventListener("change", update);
    return () => {
      lg.removeEventListener("change", update);
      xl.removeEventListener("change", update);
    };
  }, []);
  return interval;
}

const featureKeysOf = (p: Record<string, unknown> | null | undefined) =>
  Object.keys(p ?? {});

/**
 * Default tooltip title key: the first key (in the feature's own order) that
 * contains "name" (name, NAME_EN, shapeName, placeName, ...), else the first
 * containing "province", else the H3 cell index (cell_index, h3, hex_id, ...),
 * which the tooltip shows in hexadecimal. Empty values are skipped.
 */
export function findNameKey(
  properties: Record<string, unknown> | null | undefined,
): string | undefined {
  const keys = Object.keys(properties ?? {}).filter((k) => {
    const v = properties?.[k];
    return v !== null && v !== undefined && String(v).trim() !== "";
  });
  const has = (word: string) => (k: string) => k.toLowerCase().includes(word);
  return (
    keys.find(has("name")) ??
    keys.find(has("province")) ??
    keys.find((k) => H3_FIELD.test(k))
  );
}

/** Legend stacking rank by layer kind, top first. */
const LEGEND_ORDER: Record<MapLayer["kind"], number> = {
  point: 0,
  polygon: 1,
  h3: 2,
  line: 3,
};

const SOURCE_ID = "pmtiles-archive";
/**
 * One MapLibre source per PMTiles layer, so each can carry its own zoom range
 * (a coarse layer such as provinces often has no tiles at the archive's max zoom).
 */
/** A feature's `aliases` value as { key: label }: an object or a JSON string; blank labels dropped. */
function parseAliases(raw: unknown): Record<string, string> {
  let value = raw;
  if (typeof value === "string") {
    try {
      value = JSON.parse(value);
    } catch {
      return {};
    }
  }
  if (!value || typeof value !== "object" || Array.isArray(value)) return {};
  const out: Record<string, string> = {};
  for (const [key, label] of Object.entries(value)) {
    if (typeof label === "string" && label.trim()) out[key] = label.trim();
  }
  return out;
}

const sourceIdFor = (layerId: string, vector: boolean) =>
  vector ? `${SOURCE_ID}:${layerId}` : SOURCE_ID;
const H3_KEY = H3_FIELD;
const CLUSTER_SOURCE_PREFIX = `${SOURCE_ID}:cluster:`;

/** Resolve a PMTiles source to a URL; a File becomes a blob URL that is revoked on change. */
function useArchiveUrl(source: string | File | null): string {
  // Always a bare URL: a `pmtiles://` prefix on the input is dropped here, since
  // the map source and the shared archive cache each add or expect it themselves.
  const [url, setUrl] = useState(() =>
    typeof source === "string" ? stripScheme(source) : "",
  );
  useEffect(() => {
    if (source === null) {
      setUrl("");
      return;
    }
    if (typeof source === "string") {
      setUrl(stripScheme(source));
      return;
    }
    const blobUrl = URL.createObjectURL(source);
    setUrl(blobUrl);
    return () => {
      // Drop the cached archive and its protocol entry with the blob URL.
      forgetArchive(blobUrl);
      URL.revokeObjectURL(blobUrl);
    };
  }, [source]);
  return url;
}

/**
 * The bare map, without the Settings control. Plots a PMTiles archive, a
 * GeoJSON file, or plain JSON records (points by lat/lon, hexagons by H3 index)
 * and draws each layer found. Styling defaults are computed from the data;
 * `layers` overrides any field.
 *
 * Base map, base map visibility and layer edits are controlled by props, and
 * `onLayersChange` reports the resolved layers, so any controller can drive it.
 * `CRCMap` is this map plus the stock Settings control.
 */
export default function CRCMapView({
  source,
  format,
  layers: overrides,
  layerOrder,
  bbox,
  basemapStyle,
  crcData = true,
  uiStyle: fallbackUiStyle = "light",
  baseMap: baseMapProp,
  basemapVisible = true,
  edits = NO_EDITS,
  onLayersChange,
  showTooltip = true,
  height = "100%",
  className,
}: CRCMapViewProps) {
  const mode = detectFormat(source, format);
  const url = useArchiveUrl(
    mode === "pmtiles" ? (source as string | File) : null,
  );
  const legendInterval = useLegendInterval();
  const mapRef = useRef<MapRef | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  /** True while the pointer is over an overlay (legend, controls) rather than the map canvas. */
  const overOverlayRef = useRef(false);
  const removePinHandlerRef = useRef<(() => void) | null>(null);
  useEffect(() => () => removePinHandlerRef.current?.(), []);
  // Attach the pin image handler as soon as the map exists, before its first
  // draw asks for an image.
  const setMapRef = useCallback((ref: MapRef | null) => {
    mapRef.current = ref;
    removePinHandlerRef.current?.();
    removePinHandlerRef.current = ref ? addPinImageHandler(ref.getMap()) : null;
  }, []);
  const protocolReady = usePmtilesProtocol(mode === "pmtiles");
  const baseMap: BaseMapStyle =
    baseMapProp ?? (fallbackUiStyle === "dark" ? "dark" : "default");
  // Legend, tooltip and control theme follow the selected base map.
  const uiStyle = getBaseMapUiStyle(baseMap);
  // A `basemapStyle` from the caller replaces the Default and Light styles.
  const velo = useVeloBasemap(baseMap === "default" && !basemapStyle);
  const mapStyle =
    baseMap === "dark"
      ? DARK_STYLE
      : baseMap === "default"
        ? (basemapStyle ?? velo)
        : (basemapStyle ?? POSITRON_STYLE_URL);
  const [discovered, setDiscovered] = useState<MapLayer[]>([]);
  const [geo, setGeo] = useState<FeatureCollection | null>(null);
  const [error, setError] = useState<string | null>(null);
  // True until the layers are resolved (archive metadata, or JSON read and parsed).
  const [discovering, setDiscovering] = useState(true);
  // True from the first tile request of the data sources until the map is idle.
  const [tilesLoading, setTilesLoading] = useState(false);
  const [range, setRange] = useState<
    Record<string, { min: number; max: number }>
  >({});
  const [hover, setHover] = useState<{
    x: number;
    y: number;
    feature: MapGeoJSONFeature;
    /** Id of the layer the feature belongs to. */
    layerId: string | undefined;
  } | null>(null);

  // A new source must not be drawn with the previous one's layers, features,
  // legend ranges or hover: the effects below only replace them after the
  // first render, and e.g. GeoJSON -> PMTiles would mount the archive's tile
  // sources for layers that are not in it. Reset during the render in which
  // the source changes, so no stale render happens.
  const [renderedSource, setRenderedSource] = useState(source);
  const [renderedFormat, setRenderedFormat] = useState(format);
  if (renderedSource !== source || renderedFormat !== format) {
    setRenderedSource(source);
    setRenderedFormat(format);
    setDiscovered([]);
    setGeo(null);
    setRange({});
    setHover(null);
    setError(null);
    setDiscovering(true);
    setTilesLoading(false);
  }

  useEffect(() => {
    if (mode !== "pmtiles") return;
    setGeo(null);
    if (!url) return;
    let cancelled = false;
    setError(null);
    setDiscovering(true);
    archiveToLayers(
      url,
      crcData,
      source instanceof File ? source.name : undefined,
    )
      .then((l) => {
        if (cancelled) return;
        setDiscovered(l);
        setDiscovering(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(String(e?.message ?? e));
        setDiscovering(false);
      });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, url, crcData]);

  useEffect(() => {
    if (mode !== "data") return;
    let cancelled = false;
    const controller = new AbortController();
    setError(null);
    setDiscovering(true);
    readJson(source, controller.signal)
      .then(async (json) => {
        // h3-js is loaded here only when the data has H3 indices to place.
        const { fc, layers: found } = featuresToLayers(
          await toFeatureCollectionLazy(json),
          crcData,
        );
        if (cancelled) return;
        setGeo(fc);
        setDiscovered(found);
        setDiscovering(false);
      })
      .catch((e) => {
        if (cancelled) return;
        setError(String(e?.message ?? e));
        setDiscovering(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [mode, source, crcData]);

  const geoBounds = useMemo(() => (geo ? dataBounds(geo) : null), [geo]);

  const layers = useMemo(
    () =>
      sortLayers(
        mergeLayers(contrastPointColours(discovered), overrides, crcData),
        layerOrder,
      ).map((l) =>
        applyEdit(
          l,
          edits[l.id],
          crcData,
          overrides?.find((o) => o.id === l.id)?.legendScale,
        ),
      ),
    [discovered, overrides, layerOrder, crcData, edits],
  );

  const onLayersChangeRef = useRef(onLayersChange);
  onLayersChangeRef.current = onLayersChange;
  useEffect(() => {
    onLayersChangeRef.current?.(layers);
  }, [layers]);

  // Per-layer GeoJSON for MapLibre-clustered point layers. Kept independent of `range`
  // so panning/zooming (which updates legend extents) does not hand react-map-gl a new
  // FeatureCollection and force MapLibre to re-cluster every point.
  const clusterData = useMemo(() => {
    if (!geo) return new Map<string, FeatureCollection>();
    const out = new Map<string, FeatureCollection>();
    for (const l of layers) {
      if (l.type !== "cluster" || l.countKey) continue;
      out.set(l.id, {
        ...geo,
        features: geo.features.filter(
          (f) =>
            f.properties?.[LAYER_PROP] === l.id &&
            // Missing values must not be clustered: they
            // would inflate counts and drag the average.
            (!l.visKey || hasNumericValue(f.properties?.[l.visKey])),
        ),
      });
    }
    return out;
  }, [geo, layers]);

  // The map's sources and layers. Built once per change of layers, ranges, url or data, not on
  // every render: the hover tooltip re-renders this component on each mouse move, and rebuilding
  // these (and the clustered copies of the GeoJSON) made react-map-gl compare them all again.
  const mapChildren = useMemo(
    () => (
      <>
          {mode === "pmtiles"
            ? layers.map((l) => (
                <Source
                  key={sourceIdFor(l.id, true)}
                  id={sourceIdFor(l.id, true)}
                  type="vector"
                  url={`pmtiles://${url}`}
                  minzoom={l.minZoom}
                  maxzoom={l.maxZoom}
                >
                  {buildMapLibreLayers(
                    sourceIdFor(l.id, true),
                    l,
                    range[l.id] ?? null,
                    true,
                  ).map((spec) => (
                    <Layer key={spec.id} {...(spec as unknown as LayerProps)} />
                  ))}
                </Source>
              ))
            : geo && (
                <>
                  <Source id={SOURCE_ID} type="geojson" data={geo}>
                    {layers
                      .filter((l) => l.type !== "cluster" || l.countKey)
                      .flatMap((l) =>
                        buildMapLibreLayers(
                          SOURCE_ID,
                          l,
                          range[l.id] ?? null,
                          false,
                        ),
                      )
                      .map((spec) => (
                        <Layer
                          key={spec.id}
                          {...(spec as unknown as LayerProps)}
                        />
                      ))}
                  </Source>
                  {layers
                    .filter((l) => l.type === "cluster" && !l.countKey)
                    .map((l) => (
                      <Source
                        key={`${SOURCE_ID}:cluster:${l.id}`}
                        id={`${SOURCE_ID}:cluster:${l.id}`}
                        type="geojson"
                        cluster
                        clusterRadius={50}
                        clusterProperties={
                          l.visKey
                            ? {
                                sum: ["+", ["to-number", ["get", l.visKey], 0]],
                              }
                            : undefined
                        }
                        data={clusterData.get(l.id) ?? geo}
                      >
                        {buildMapLibreLayers(
                          `${SOURCE_ID}:cluster:${l.id}`,
                          l,
                          range[l.id] ?? null,
                          false,
                        ).map((spec) => (
                          <Layer
                            key={spec.id}
                            {...(spec as unknown as LayerProps)}
                          />
                        ))}
                      </Source>
                    ))}
                </>
              )}
      </>
    ),
    [mode, layers, range, url, geo, clusterData],
  );

  const interactive = useMemo(
    () => layers.filter((l) => l.visible !== false).flatMap(interactiveIds),
    [layers],
  );

  // Legend extent: explicit min/max, else the visKey values in the current view.
  const recomputeRange = () => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    const next: Record<string, { min: number; max: number }> = {};
    for (const layer of layers) {
      if (!layer.visKey || layer.visible === false) continue;
      if (layer.min !== undefined && layer.max !== undefined) {
        next[layer.id] = { min: layer.min, max: layer.max };
        continue;
      }
      let min = Number.POSITIVE_INFINITY;
      let max = Number.NEGATIVE_INFINITY;
      // Rendered features only: querySourceFeatures also returns every loaded
      // tile's features, including polygons outside the viewport.
      const ids = interactiveIds(layer).filter((id) => map.getLayer(id));
      if (!ids.length) continue;
      for (const f of map.queryRenderedFeatures(undefined, { layers: ids })) {
        // A cluster pin carries the sum of its members' values.
        const count = Number(f.properties?.point_count);
        const v =
          count > 0 && f.properties?.sum !== undefined
            ? Number(f.properties.sum) / count
            : Number(f.properties?.[layer.visKey]);
        if (Number.isFinite(v) && v > -1e29) {
          if (v < min) min = v;
          if (v > max) max = v;
        }
      }
      if (min <= max) {
        next[layer.id] = {
          min: layer.min ?? min,
          max: layer.max ?? (max === min ? min + 1 : max),
        };
      }
    }
    setRange((prev) => (sameRanges(prev, next) ? prev : next));
  };

  // A restyle can change a layer's colour field or visibility: refresh the
  // legend extent once the map has redrawn.
  const rangeKey = layers
    .map(
      (l) =>
        `${l.id}:${l.visKey ?? ""}:${l.visible === false}:${l.min}:${l.max}`,
    )
    .join("|");
  useEffect(() => {
    const map = mapRef.current?.getMap();
    if (!map) return;
    recomputeRange();
    map.once("idle", recomputeRange);
    return () => {
      map.off("idle", recomputeRange);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rangeKey]);

  // Without a bbox: fit to the archive's header bounds (else to the loaded data
  // extent), or to the extent of GeoJSON features.
  const needsDataExtentRef = useRef(false);
  useEffect(() => {
    needsDataExtentRef.current = false;
    if (bbox || mode !== "pmtiles" || !url || !discovered.length) return;
    let cancelled = false;
    archiveBounds(url).then((found) => {
      const map = mapRef.current;
      if (cancelled || !map) return;
      if (!found) {
        needsDataExtentRef.current = true; // header has no usable bounds
        fitToDataExtent();
        return;
      }
      const [w, s, e, n] = found.bounds;
      if (w === e || s === n) {
        map.jumpTo({ center: [w, s], zoom: Math.min(found.maxZoom, 12) });
      } else {
        map.fitBounds(
          [
            [w, s],
            [e, n],
          ],
          { padding: 40, duration: 0, maxZoom: found.maxZoom },
        );
      }
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mode, url, discovered, bbox]);

  const fitBounds = (b: Bounds) => {
    const [w, s, e, n] = b;
    if (w === e && s === n)
      mapRef.current?.jumpTo({ center: [w, s], zoom: 12 });
    else
      mapRef.current?.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding: 40, duration: 0 },
      );
  };
  useEffect(() => {
    if (!bbox && geoBounds) fitBounds(geoBounds);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [geoBounds, bbox]);

  function fitToDataExtent() {
    const map = mapRef.current?.getMap();
    if (!map) return;
    let w = Infinity;
    let s = Infinity;
    let e = -Infinity;
    let n = -Infinity;
    const visit = (c: unknown): void => {
      if (Array.isArray(c) && typeof c[0] === "number") {
        w = Math.min(w, c[0]);
        e = Math.max(e, c[0]);
        s = Math.min(s, c[1] as number);
        n = Math.max(n, c[1] as number);
      } else if (Array.isArray(c)) c.forEach(visit);
    };
    for (const layer of layers) {
      const sourceId = sourceIdFor(layer.id, true);
      if (!map.getSource(sourceId)) continue;
      for (const f of map.querySourceFeatures(sourceId, {
        sourceLayer: layer.id,
      })) {
        visit((f.geometry as { coordinates?: unknown }).coordinates);
      }
    }
    if (w > e) return; // nothing loaded yet; try again on the next tile load
    needsDataExtentRef.current = false;
    if (w === e && s === n) {
      mapRef.current?.jumpTo({ center: [w, s], zoom: 12 });
    } else {
      mapRef.current?.fitBounds(
        [
          [w, s],
          [e, n],
        ],
        { padding: 40, duration: 0 },
      );
    }
  }

  const bboxKey = bbox?.join(",");
  useEffect(() => {
    if (!bbox) return;
    mapRef.current?.fitBounds(
      [
        [bbox[0], bbox[1]],
        [bbox[2], bbox[3]],
      ],
      { padding: 40, duration: 0 },
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bboxKey, protocolReady, url, geo]);

  const hoverLayer = hover
    ? layers.find((l) => l.id === hover.layerId)
    : undefined;
  const hoverLayerConfig = hoverLayer?.tooltip;
  const hoverTooltip =
    !showTooltip || hoverLayerConfig === false
      ? null
      : (hoverLayerConfig ?? {});
  // An `aliases` property on the feature ({ key: label }, as an object or a
  // JSON string, which is how vector tiles carry it) labels the other keys.
  const aliasesKey = Object.keys(hover?.feature.properties ?? {}).find((k) =>
    /^aliases$/i.test(k),
  );
  const dataAliases = parseAliases(
    aliasesKey ? hover?.feature.properties?.[aliasesKey] : undefined,
  );
  const visKeyDefaults = {
    aliases: {} as Record<string, string>,
    formats: {} as Record<string, (v: string | number) => string>,
  };
  if (hoverLayer?.visKey) {
    const { visKey, percent } = hoverLayer;
    // A count ("Cyclones", unit "hurricanes") shows as a plain number.
    const unit = displayUnit(hoverLayer, dataAliases[visKey]);
    // The row label describes the value itself (the legend/tooltip title
    // carries the hazard name): always the humanised key.
    // The alias set in Settings wins.
    visKeyDefaults.aliases[visKey] =
      edits[hoverLayer.id]?.metricLabel?.trim() ||
      hoverLayer.fieldInfo?.[visKey]?.label?.trim() ||
      dataAliases[visKey] ||
      (PERCENTILE_KEY.test(visKey)
        ? percentileTitle(visKey)
        : labelledKey(visKey));
    // A count (building_count) shows in full, never as 9M / 12k.
    const isCount = isCountLabel(visKey, dataAliases[visKey]);
    visKeyDefaults.formats[visKey] = percent
      ? (v) => formatPercent(v)
      : isCount
        ? (v) =>
            Number.isFinite(Number(v))
              ? Number(v).toLocaleString("en-US", { maximumFractionDigits: 2 })
              : String(v)
        : (v) =>
            `${formatCompact(v)}${unit ? (unit === "%" ? "%" : ` ${unit}`) : ""}`;
  }

  // Hex layer described by the archive's crc block: the value semantics is the
  // tooltip title, value_rp10 reads "rp10", and the hex id is a labelled row.
  const crcHex =
    hoverLayer?.kind === "h3" && hoverLayer.semantics ? hoverLayer : undefined;
  // Only the visKey has a formatter, so the tooltip draws it as the one big
  // metric; the other value fields go to the footer as pre-formatted text.
  const hoverProps: Record<string, unknown> = { ...hover?.feature.properties };
  if (crcHex) {
    const hexUnit = displayUnit(crcHex);
    const withUnit = (v: unknown, key: string) => {
      const declared = fieldUnit(crcHex.fieldInfo, key);
      const u = declared !== undefined ? declared : hexUnit;
      return `${formatCompact(v as number)}${u ? ` ${u}` : ""}`;
    };
    for (const key of Object.keys(hoverProps)) {
      if (/^value_/i.test(key)) {
        visKeyDefaults.aliases[key] = PERCENTILE_KEY.test(key)
          ? percentileTitle(key)
          : humanise(key.replace(/^value_/i, ""));
        if (key !== crcHex.visKey)
          hoverProps[key] = withUnit(hoverProps[key], key);
      } else if (H3_KEY.test(key)) {
        visKeyDefaults.aliases[key] = "Hex ID";
      }
    }
  }
  // Pre-aggregated cluster pins (e.g. CDT Express geo-clusters)
  const countKey = hoverLayer?.countKey;
  const clusterCount = countKey ? Number(hoverProps[countKey]) : Number.NaN;
  const isClusterPin = Number.isFinite(clusterCount) && clusterCount > 1;
  if (countKey) {
    if (countKey !== "count" && countKey in hoverProps) {
      hoverProps.count = hoverProps[countKey];
      delete hoverProps[countKey];
    }
    if (!isClusterPin) delete hoverProps.count;
  }
  for (const key of Object.keys(hoverProps)) {
    visKeyDefaults.aliases[key] ??= PERCENTILE_KEY.test(key)
      ? percentileTitle(key)
      : labelledKey(key);
  }

  // With crcData, horizon (year) and pathway go to the header chips, not the table: from the
  // hovered feature's fields.
  const featureKeys = Object.keys(hover?.feature.properties ?? {});
  const horizonKey = crcData
    ? featureKeys.find((k) => HORIZON_KEY.test(k))
    : undefined;
  const pathwayKey = crcData
    ? featureKeys.find((k) => PATHWAY_KEY.test(k))
    : undefined;
  const chipValue = (key: string | undefined) => {
    const v = key ? hover?.feature.properties?.[key] : undefined;
    return v !== undefined && v !== null && String(v).trim() !== ""
      ? String(v)
      : null;
  };
  // A horizon of 0 (or no horizon) means none: no chip.
  const horizonRaw = crcData ? chipValue(horizonKey) : null;
  const horizonChip =
    horizonRaw !== null && Number(horizonRaw) === 0 ? null : horizonRaw;
  const pathwayChip = crcData ? chipValue(pathwayKey) : null;
  const chipKeys = new Set([horizonKey, pathwayKey].filter(Boolean));

  const hiddenKeys = new Set(
    [
      ...TOOLTIP_HIDDEN_KEYS.common,
      LAYER_PROP,
      ...(hoverLayer ? TOOLTIP_HIDDEN_KEYS[hoverLayer.kind] : []),
    ].map((k) => k.toLowerCase()),
  );

  // Supertitle: the feature's first "name" field (point layers also accept a
  // "site" field, checked after "name"), else (H3 layers) the cell index in
  // hexadecimal. The cell index row is then left out of the table.
  const hoverKeys = Object.keys(hover?.feature.properties ?? {}).filter(
    (k) => String(hover?.feature.properties?.[k] ?? "").trim() !== "",
  );
  const nameKey =
    hoverTooltip?.titleKey ??
    hoverKeys.find((k) => k.toLowerCase().includes("name")) ??
    (hoverLayer?.kind === "point"
      ? hoverKeys.find((k) => k.toLowerCase().includes("site"))
      : undefined);
  const hexKey =
    hoverLayer?.kind === "h3" && !nameKey
      ? Object.keys(hover?.feature.properties ?? {}).find((k) => H3_KEY.test(k))
      : undefined;
  const hexTitle = hexKey ? h3ToHex(hover?.feature.properties?.[hexKey]) : null;
  // Points and polygons with a "city" field append it to the name: "Name - City".
  const cityKey =
    !hoverTooltip?.supertitle &&
    (hoverLayer?.kind === "point" || hoverLayer?.kind === "polygon")
      ? hoverKeys.find((k) => /^city([_ -]?name)?$/i.test(k) && k !== nameKey)
      : undefined;
  const nameText = nameKey
    ? String(hover?.feature.properties?.[nameKey])
    : undefined;
  const cityText = cityKey
    ? String(hover?.feature.properties?.[cityKey]).trim()
    : undefined;
  const superTitleText =
    hoverTooltip?.supertitle ??
    (cityText
      ? nameText && nameText.trim().toLowerCase() !== cityText.toLowerCase()
        ? `${nameText} - ${cityText}`
        : cityText
      : (nameText ?? hexTitle ?? undefined));

  // Title: the hazard name only (never a value field, those are in the metric
  // rows). A layer from the archive's crc block uses its semantics, as the
  // legend does; otherwise the name of the hazard inferred from the field.
  const hazardTitle =
    hoverTooltip?.title ??
    (hoverLayer?.semantics
      ? // The Settings alias renames the value row, not the hazard.
        edits[hoverLayer.id]?.metricLabel?.trim()
        ? hoverLayer.semantics.trim().replace(/^\w/, (c) => c.toUpperCase())
        : hoverLayer.title
      : (
          hazardFor(
            hoverLayer?.semantics,
            hoverLayer?.visKey,
            hoverLayer?.id,
          ) ??
          hoverLayer?.nameHints
            ?.map((h) => hazardFor(undefined, h))
            .find((h) => h !== undefined)
        )?.label);

  // Filled polygon/hex/point layers (gradient or flat fill) whose name reads as a
  // known hazard (layer fields, or the tooltip title) get the hazard icon on a swatch of the hovered feature's colour.
  const filledLayer =
    hoverLayer &&
    (hoverLayer.kind === "polygon" ||
      hoverLayer.kind === "h3" ||
      hoverLayer.kind === "point") &&
    fillModeOf(hoverLayer) !== "none"
      ? hoverLayer
      : undefined;
  const hazardIcon = filledLayer
    ? hazardIconFor(
        filledLayer.semantics,
        filledLayer.title,
        filledLayer.visKey,
        filledLayer.id,
        hazardTitle,
        ...(filledLayer.nameHints ?? []),
      )
    : undefined;
  // Only a known hazard (one with an icon) gets the colour swatch; other value
  // keys, risk scores included, show the title without one.
  const swatchLayer = filledLayer && hazardIcon ? filledLayer : undefined;
  let swatchColour: string | undefined;
  if (swatchLayer) {
    const ramp = layerColours(swatchLayer);
    const extent = range[swatchLayer.id];
    const value = swatchLayer.visKey
      ? Number(hover?.feature.properties?.[swatchLayer.visKey])
      : Number.NaN;
    swatchColour =
      (ramp && extent
        ? colourAtValue(
            value,
            extent.min,
            extent.max,
            ramp,
            isEqualInterval(legendScaleOf(swatchLayer)),
          )
        : null) ??
      (fillModeOf(swatchLayer) === "solid" || !swatchLayer.visKey
        ? swatchLayer.fillColor
        : undefined) ??
      (ramp ? ramp[Math.min(3, ramp.length - 1)] : undefined);
  }

  // A point's own latitude/longitude fields go to the footer's Lat/Lon line;
  // without them, a Point geometry's coordinates (GeoJSON [lng, lat]) do.
  const latKey = featureKeysOf(hover?.feature.properties).find((k) =>
    /^(lat|latitude)$/i.test(k),
  );
  const lonKey = featureKeysOf(hover?.feature.properties).find((k) =>
    /^(lon|lng|long|longitude)$/i.test(k),
  );
  const geometry = hover?.feature.geometry as
    { type?: string; coordinates?: unknown } | null | undefined;
  const [geoLng, geoLat] =
    geometry?.type === "Point" && Array.isArray(geometry.coordinates)
      ? (geometry.coordinates as unknown[]).map(Number)
      : [];
  const pointCoordinates =
    hoverLayer?.kind !== "point" || isClusterPin
      ? null
      : latKey && lonKey
        ? {
            lat: Number(hover?.feature.properties?.[latKey]),
            lng: Number(hover?.feature.properties?.[lonKey]),
          }
        : Number.isFinite(geoLat) && Number.isFinite(geoLng)
          ? { lat: geoLat, lng: geoLng }
          : null;

  // Stacked top to bottom: points, then polygons, then hexagons (lines last).
  // Array.sort is stable, so layers of one kind keep their draw order.
  const legends = layers
    .filter(
      (l) =>
        l.visible !== false &&
        l.visKey &&
        range[l.id] &&
        (usesSizeLegend(l) || layerColours(l)),
    )
    .sort((a, b) => LEGEND_ORDER[a.kind] - LEGEND_ORDER[b.kind]);

  // Rows the tooltip lists: the layer's valueKeys, else the feature's own fields.
  const tooltipValueKeys = hoverTooltip
    ? (hoverTooltip.valueKeys
        ? [
            // The field the layer is coloured by always shows its value, also
            // after it is changed in Settings to one the list does not name.
            ...(hoverLayer?.visKey &&
            !hoverTooltip.valueKeys.includes(hoverLayer.visKey)
              ? [hoverLayer.visKey]
              : []),
            ...hoverTooltip.valueKeys,
          ]
        : Object.keys(hoverProps)
      ).filter(
        (k) =>
          k !== nameKey &&
          k !== cityKey &&
          k !== aliasesKey &&
          k !== hexKey &&
          !(pointCoordinates && (k === latKey || k === lonKey)) &&
          !(hoverTooltip.valueKeys ? false : chipKeys.has(k)) &&
          (hoverTooltip.valueKeys || !hiddenKeys.has(k.toLowerCase())) &&
          (hoverTooltip.valueKeys ? true : !isIdKey(k)),
      )
    : [];
  const hasTooltipContent =
    tooltipValueKeys.length > 0 ||
    Boolean(superTitleText) ||
    Boolean(pointCoordinates) ||
    Boolean(hoverTooltip?.footerKeys?.length) ||
    Boolean(countKey) ||
    Boolean(hoverTooltip?.title);

  return (
    <div
      ref={containerRef}
      className={className}
      data-crc-ui-style={uiStyle}
      // Legends, controls and popovers sit over the map but are not part of its
      // canvas, so the map never sees the pointer leave a feature when it moves
      // onto them (React also bubbles events out of portalled popovers). Drop
      // the hover so no tooltip shows for features hidden under an overlay.
      onMouseOver={(e) => {
        const onCanvas = !!(e.target as Element).closest(
          ".maplibregl-canvas-container",
        );
        overOverlayRef.current = !onCanvas;
        if (!onCanvas) setHover((h) => (h ? null : h));
      }}
      onMouseLeave={() => {
        overOverlayRef.current = false;
      }}
      style={{ position: "relative", width: "100%", height }}
    >
      {error && (
        <p role="alert" style={{ position: "absolute", zIndex: 1, margin: 8 }}>
          Could not read archive: {error}
        </p>
      )}
      {(mode === "pmtiles" ? protocolReady && url : geo) && mapStyle && (
        <MapGL
          ref={setMapRef}
          mapStyle={(basemapVisible ? mapStyle : EMPTY_STYLE) as string}
          attributionControl={false}
          initialViewState={
            bbox || geoBounds
              ? {
                  bounds: (bbox ?? geoBounds) as Bounds,
                  fitBoundsOptions: { padding: 40 },
                }
              : { longitude: 0, latitude: 20, zoom: 1 }
          }
          interactiveLayerIds={interactive}
          onMoveEnd={recomputeRange}
          onIdle={() => {
            setTilesLoading(false);
            // Once per settled draw, not once per tile: each call queries every
            // rendered feature.
            recomputeRange();
          }}
          onSourceData={(e) => {
            if (!e.sourceId.startsWith(SOURCE_ID)) return;
            // Data tiles in flight (first load, pan, zoom); `onIdle` clears it.
            if (!e.isSourceLoaded) setTilesLoading(true);
            else if (needsDataExtentRef.current) fitToDataExtent();
          }}
          onMouseMove={(e) => {
            // The pointer is over a legend/control drawn above the map: features
            // beneath it must not trigger a tooltip.
            if (overOverlayRef.current) {
              setHover((h) => (h ? null : h));
              return;
            }
            const f = e.features?.[0];
            setHover(
              f
                ? {
                    x: e.point.x,
                    y: e.point.y,
                    feature: f,
                    layerId:
                      f.sourceLayer ??
                      (f.properties?.[LAYER_PROP] as string | undefined) ??
                      // MapLibre-aggregated clusters carry neither; the layer id
                      // is the tail of their per-layer cluster source id.
                      (f.source.startsWith(CLUSTER_SOURCE_PREFIX)
                        ? f.source.slice(CLUSTER_SOURCE_PREFIX.length)
                        : undefined),
                  }
                : null,
            );
          }}
          onMouseLeave={() => setHover(null)}
          // Leaving the canvas for any overlay (legend, Settings button or its
          // popover, attribution) or out of the map: react-map-gl re-queries
          // features at the new position and would keep a feature hidden under
          // the overlay "hovered", so drop the hover explicitly.
          onMouseOut={() => setHover(null)}
          cursor={hover ? "pointer" : "grab"}
          style={{ width: "100%", height: "100%" }}
        >
          <AttributionControl position="bottom-left" compact />
          {mapChildren}
        </MapGL>
      )}

      {/* Legends stack in separate cards flush with the right and bottom edges.
          Corners that touch an edge are square, the others rounded. */}
      <div
        style={{
          position: "absolute",
          right: 0,
          bottom: 0,
          display: "flex",
          flexDirection: "column",
          alignItems: "stretch",
          gap: 6,
          zIndex: 2,
        }}
      >
        {legends.map((l, i) => {
          const legendUnit = l.percent ? "%" : displayUnit(l);
          const legendBase =
            l.title ?? (l.visKey ? labelledKey(l.visKey) : undefined);
          const legendTitle = legendUnit
            ? `${legendBase} (${legendUnit})`
            : legendBase;
          // "Hex Depth – Depth (m)": the layer name (humanised unless the user
          // named it) then the legend title.
          const name = edits[l.id]?.name?.trim() || humanise(l.id);
          // A lone layer needs no name to tell it apart.
          const composed =
            layers.length === 1 ? legendTitle : `${name} – ${legendTitle}`;
          const isLast = i === legends.length - 1;
          const hint = legendHint(l);
          return (
            <div
              key={l.id}
              className={mapOverlayPanelClass(uiStyle, {
                placement: "bottom-right",
              })}
              style={{
                borderRadius: isLast ? "6px 0 0 0" : "6px 0 0 6px",
              }}
            >
              <div style={{ padding: "12px 20px" }}>
                <div
                  // A known hazard explains itself: its semantics in the shared
                  // overlay tooltip (same one the legend's info uses).
                  data-tooltip-id={
                    hint ? MAP_OVERLAY_TOOLTIP_ID : undefined
                  }
                  data-tooltip-content={hint}
                  style={{
                    fontSize: 12,
                    fontWeight: 600,
                    textAlign: "center",
                    marginBottom: 6,
                    maxWidth: 260,
                    marginInline: "auto",
                    color: uiStyle === "dark" ? "#fff" : "#111",
                    cursor: hint ? "help" : undefined,
                  }}
                >
                  {composed}
                </div>
                <div style={{ display: "flex", justifyContent: "center" }}>
                  {usesSizeLegend(l) ? (
                    <SizeLegend
                      bare
                      flush
                      fillWidth
                      showCircles
                      circleDomain={range[l.id]}
                      style={uiStyle}
                      symbolColor={l.fillColor}
                      formatLabel={l.percent ? formatPercent : formatCompact}
                    />
                  ) : (
                    <MapLegend
                      legendPosition="inline"
                      mountOverlayTooltip={false}
                      scale={
                        isEqualInterval(legendScaleOf(l))
                          ? "quantile"
                          : "linear"
                      }
                      legendInterval={
                        isEqualInterval(legendScaleOf(l)) ? 2 : legendInterval
                      }
                      highlightValue={
                        hover?.layerId === l.id && l.visKey
                          ? legendHighlightValue(
                              hover.feature.properties?.[l.visKey],
                            )
                          : null
                      }
                      min={range[l.id].min}
                      max={range[l.id].max}
                      scaleColors={layerColours(l) as readonly string[]}
                      formatLegendLabel={
                        l.percent ? (v) => formatPercent(v) : formatCompact
                      }
                      style={uiStyle}
                      info={`${l.id} · ${l.visKey}`}
                    />
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
      <MapLoadingBar
        loading={!error && (discovering || tilesLoading)}
        uiStyle={uiStyle}
      />
      <MapOverlayTooltip uiStyle={uiStyle} />

      {hover && hoverTooltip && hasTooltipContent && containerRef.current && (
        <MapTooltip
          info={{
            x: hover.x,
            y: hover.y,
            object: { properties: hoverProps },
          }}
          viewportWidth={containerRef.current.clientWidth}
          viewportHeight={containerRef.current.clientHeight}
          valueKeys={tooltipValueKeys}
          keyAliases={{
            ...dataAliases,
            ...visKeyDefaults.aliases,
            ...hoverTooltip.keyAliases,
          }}
          formatValues={{
            ...visKeyDefaults.formats,
            ...hoverTooltip.formatValues,
          }}
          swatchColours={hoverTooltip.swatchColours}
          title={hazardTitle}
          titleIcon={swatchColour ? hazardIcon : undefined}
          titleSwatchColour={swatchColour}
          titleSwatchPlacement={hazardTitle ? "title" : "supertitle"}
          supertitle={superTitleText}
          footerKeys={hoverTooltip.footerKeys}
          footerLayout={countKey ? "inline" : "table"}
          showFooterRows={
            Boolean(hoverTooltip.footerKeys?.length) || Boolean(countKey)
          }
          coordinates={pointCoordinates}
          showContextChips={crcData}
          rowChips={crcData}
          horizon={horizonChip}
          pathway={pathwayChip}
          uiStyle={uiStyle === "dark" ? "light" : "dark"}
        />
      )}
    </div>
  );
}

type Ranges = Record<string, { min: number; max: number }>;

/** Same layers with the same extents: keeps the old object, so nothing downstream re-renders. */
function sameRanges(a: Ranges, b: Ranges): boolean {
  const keys = Object.keys(a);
  return (
    keys.length === Object.keys(b).length &&
    keys.every((k) => b[k] && a[k].min === b[k].min && a[k].max === b[k].max)
  );
}

/** Mirrors the paint filter: a missing or sentinel (-1e29) value is no value. */
function hasNumericValue(v: unknown): boolean {
  if (v == null || v === "") return false;
  const n = Number(v);
  return Number.isFinite(n) && n > -5e28;
}
