import type { StyleSpecification } from "maplibre-gl";
import type { BaseMapStyle } from "../shared/base-map";
import type { LayerEdits } from "./layer-edits";

/** Hover tooltip content for one layer. Every field is optional. */
export type MapLayerTooltip = {
  /** Feature properties to list, in order. Defaults to every property. */
  valueKeys?: string[];
  /** Display label per property key. */
  keyAliases?: Record<string, string>;
  /**
   * Formatter per property key. Keys with a formatter render as metrics;
   * keys without one render in the footer.
   */
  formatValues?: Record<string, (value: string | number) => string | number>;
  /** Swatch colour per metric key. */
  swatchColours?: Record<string, string>;
  /**
   * Feature property shown as the supertitle (the line above the title). When
   * unset, the first property with "name" in its key is used.
   */
  titleKey?: string;
  /** Fixed header title. Defaults to the hazard name inferred for the layer. */
  title?: string;
  /** Fixed supertitle; overrides the name field. */
  supertitle?: string;
  /** Keys forced into the footer. */
  footerKeys?: string[];
};

export type LegendScaleKind = "linear" | "equal-interval";

/** True only when the layer opts into flat colour classes; unset means a linear ramp. */
export const isEqualInterval = (scale?: LegendScaleKind): boolean =>
  scale === "equal-interval";

/**
 * The scale in effect for a layer: the one set for its `visKey` in `fieldInfo`,
 * else the layer's own `legendScale` (unset means linear).
 */
export const legendScaleOf = (layer: {
  visKey?: string;
  legendScale?: LegendScaleKind;
  fieldInfo?: Record<string, { legendScale?: LegendScaleKind }>;
}): LegendScaleKind | undefined =>
  (layer.visKey ? layer.fieldInfo?.[layer.visKey]?.legendScale : undefined) ??
  layer.legendScale;

export type MapLayerKind = "point" | "line" | "polygon" | "h3";

/** Display metadata for one data field. */
export type FieldInfo = {
  /** Row label in the tooltip and legend title. */
  label?: string;
  /** Unit shown after values; "" for none. */
  unit?: string;
  /** Legend and fill scale when this field is the layer's `visKey`; overrides the layer's `legendScale`. */
  legendScale?: LegendScaleKind;
};

/** Every field optional — unset fields fall back to the computed default. */
export type MapLayerStyle = {
  /** Feature property driving a data-driven colour ramp. Omit for a flat fillColor/lineColor. */
  visKey?: string;
  /** Explicit list of colours applied across visKey's range. */
  colorScheme?: string | readonly string[];
  min?: number;
  max?: number;
  /**
   * `equal-interval`: [min, max] split into equal-width classes, one flat
   * swatch per colour, in the legend and on the map. The risk-score defaults
   * use it. Default `linear`: a continuous colour ramp.
   */
  legendScale?: LegendScaleKind;
  /** Values are 0–1 fractions: legend labels show them as percentages. */
  percent?: boolean;
  unit?: string;
  /** Legend title shown below the ramp, before the unit. Defaults to visKey. */
  title?: string;
  /** Flat fill (polygon/h3) or point fill when visKey is not set. */
  fillColor?: string;
  fillOpacity?: number;
  /** Outline (polygon/h3), stroke (point), or the line's own colour (line). */
  strokeColor?: string;
  strokeWidth?: number;
  /** Point layers only. A fixed pixel radius, or a feature property to scale by. */
  radius?: number | string;
  visible?: boolean;
  /**
   * How to render the layer, overriding its geometry default. Points:
   * `heatmap`, `symbol` (text label from `labelKey`), `cluster` (GeoJSON/JSON
   * only). Polygons and hexagons: `fill-extrusion` (height from `heightKey`).
   * Anything else keeps the default for the layer's kind.
   */
  type?: "heatmap" | "symbol" | "cluster" | "fill-extrusion";
  /**
   * `cluster` layers whose features are already aggregated centroids (e.g. CDT
   * Express geo-clusters): the property holding each one's asset count. The
   * pins show it as their label and are not clustered again.
   */
  countKey?: string;
  /** `symbol` layers: feature property shown as the label. */
  labelKey?: string;
  /** `fill-extrusion` layers: feature property giving the height in metres. Defaults to visKey. */
  heightKey?: string;
  /**
   * Draw order, lower first (bottom). Defaults to the kind rank:
   * polygon 0, h3 1, line 2, point 3.
   */
  order?: number;
  /** Hover tooltip content, or false to turn the tooltip off for this layer. */
  tooltip?: MapLayerTooltip | false;
};

export type MapLayer = MapLayerStyle & {
  /** Layer id. For PMTiles it is vector_layers[].id (the MapLibre source-layer); for GeoJSON/JSON, one of points, lines, polygons, hexagons. */
  id: string;
  kind: MapLayerKind;
  /** Field names found in the data for this layer, with their types. */
  fields?: Record<string, string>;
  /**
   * Label and unit per field key, e.g. `{ depth_m: { label: "Depth", unit: "m" } }`.
   * Used before any unit is guessed from the hazard table or the key name, so a
   * field that is not in the hazard's unit can say so. An empty `unit` means the
   * field is unitless. For the layer's `visKey` it overrides `unit`.
   */
  fieldInfo?: Record<string, FieldInfo>;
  /** value_semantics for the layer, as written (e.g. "riverine flood depth"). */
  semantics?: string;
  /**
   * Names that hint at the hazard and unit when a field key does not (the
   * PMTiles layer id and file name, e.g. "global_frost_days_building_points").
   * Set by discovery; used when the value key is changed in Settings.
   */
  nameHints?: string[];
  /** Set when an id-like `visKey` was dropped: draw the flat `fillColor` instead. */
  flatFill?: boolean;
  /**
   * Zoom range of this layer's tiles (PMTiles). Its vector source uses it so
   * MapLibre overzooms the last tiles instead of requesting empty ones.
   */
  minZoom?: number;
  maxZoom?: number;
};

export type CRCMapViewProps = {
  /**
   * The data to plot: a .pmtiles archive (https URL, pmtiles:// URL, File, or blob
   * URL), a GeoJSON/JSON file (URL or File), or an already-parsed GeoJSON object
   * or array of records. JSON records without geometry are placed by an H3 index
   * field (`h3`, `hex_id`, ...) or by `lat`/`lon` fields.
   */
  source: string | File | object;
  /** Force the format when it cannot be guessed from the file name. */
  format?: "pmtiles" | "geojson" | "json";
  /** Optional per-layer, per-field overrides, matched to the discovered layers by id. */
  layers?: ({ id: string } & MapLayerStyle)[];
  /**
   * Layer ids in draw order, bottom to top. Layers not listed draw beneath the
   * listed ones, in their inferred order. Defaults to polygon, h3, line, point.
   */
  layerOrder?: string[];
  /**
   * Optional `[west, south, east, north]` in degrees. When set, the view fits to
   * it on load and whenever it changes. When omitted, the view fits to the
   * archive's bounds, or to the extent of the loaded data if the archive has none.
   */
  bbox?: [number, number, number, number];
  /**
   * MapLibre style (URL or style object) that replaces the Default and Light base
   * maps. Defaults to the VELO-branded Carto Positron for Default and plain
   * Positron for Light. Pass an inline style to draw without a tile server.
   */
  basemapStyle?: string | StyleSpecification;
  /**
   * The archive holds CRC data. On by default. Tooltips show its horizon (year)
   * and pathway as chips under the header instead of table rows, and risk value
   * keys (`dcr_score`, `cvar_95`, `expected_impact`, or any key containing
   * "risk") get the Visual Eyes risk colours with an equal-interval legend.
   */
  crcData?: boolean;
  /**
   * Legend and tooltip theme, used to pick the base map when `baseMap` is not
   * set. Otherwise the theme follows `baseMap`.
   */
  uiStyle?: "light" | "dark";
  /** Selected base map. Defaults to the VELO default, or dark when `uiStyle` is "dark". */
  baseMap?: BaseMapStyle;
  /** Whether the base map is drawn at all. Default true. */
  basemapVisible?: boolean;
  /** Per-layer edits (visibility, name, colours, ...) applied over the layers. */
  edits?: LayerEdits;
  /**
   * Called with the resolved layers (discovered, merged with `layers`, edits
   * applied) whenever they change. Build a custom layer controller from these.
   */
  onLayersChange?: (layers: MapLayer[]) => void;
  /**
   * Show the hover tooltip. Default true. `false` turns it off for every layer;
   * a layer's own `tooltip: false` still applies when this is true.
   */
  showTooltip?: boolean;
  /** Height of the map. Default `"100%"`: fills its container, which needs a height of its own. Pass a number (px) or any CSS length for a fixed size. */
  height?: number | string;
  className?: string;
};

export type ControlsPlacement =
  "above-right" | "above-left" | "overlay-top-right" | "overlay-top-left";

export type CRCMapProps = Omit<
  CRCMapViewProps,
  "baseMap" | "basemapVisible" | "edits" | "onLayersChange"
> & {
  /** Show the Settings control (base map, layer visibility and styles). On by default. */
  controls?: boolean;
  /**
   * Where the Settings control sits. `above-*` puts it in a bar just above the
   * map; `overlay-top-*` floats it over the map's upper corner. Default
   * `above-right`. `height` covers the whole component, bar included.
   */
  controlsPlacement?: ControlsPlacement;
};
