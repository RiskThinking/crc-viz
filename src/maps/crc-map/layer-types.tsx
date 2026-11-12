import type { ComponentType } from "react";
import {
  MdBlurOn,
  MdBubbleChart,
  MdCategory,
  MdGridOn,
  MdHexagon,
  MdLabel,
  MdLens,
  MdScatterPlot,
  MdSquare,
  MdTimeline,
  MdViewInAr,
} from "react-icons/md";

/**
 * Semantic map / data-layer types for Config UI and future style editors.
 * Broader than MapLibre `type` alone — includes H3, clusters, etc.
 */
export type MapLayerType =
  | "point"
  | "multipoint"
  | "line"
  | "multiline"
  | "polygon"
  | "multipolygon"
  | "h3"
  | "circle"
  | "symbol"
  | "heatmap"
  | "cluster"
  | "fill-extrusion"
  | "unknown";

export type MapLayerTypeMeta = {
  /** Stable id — same as MapLayerType. */
  id: MapLayerType;
  /** Short UI label. */
  label: string;
  /** Longer hint for tooltips. */
  description: string;
  /** MapLibre-oriented render hint when applicable. */
  maplibreTypes?: readonly string[];
  Icon: ComponentType<{
    size?: number;
    className?: string;
    "aria-hidden"?: boolean;
  }>;
};

export const MAP_LAYER_TYPE_META: Record<MapLayerType, MapLayerTypeMeta> = {
  point: {
    id: "point",
    label: "Point",
    description: "Point features rendered as circles on the map.",
    maplibreTypes: ["circle", "symbol"],
    Icon: MdLens,
  },
  multipoint: {
    id: "multipoint",
    label: "MultiPoint",
    description: "Features with multiple point coordinates.",
    maplibreTypes: ["circle", "symbol"],
    Icon: MdScatterPlot,
  },
  line: {
    id: "line",
    label: "Line",
    description: "Paths and boundaries as LineString geometry.",
    maplibreTypes: ["line"],
    Icon: MdTimeline,
  },
  multiline: {
    id: "multiline",
    label: "MultiLine",
    description: "Features with multiple line parts.",
    maplibreTypes: ["line"],
    Icon: MdTimeline,
  },
  polygon: {
    id: "polygon",
    label: "Polygon",
    description: "Filled polygon areas.",
    maplibreTypes: ["fill", "line"],
    Icon: MdSquare,
  },
  multipolygon: {
    id: "multipolygon",
    label: "MultiPolygon",
    description: "Features with multiple polygon parts.",
    maplibreTypes: ["fill", "line"],
    Icon: MdSquare,
  },
  h3: {
    id: "h3",
    label: "Hexagon",
    description: "Hexagonal H3 cells (indexed grid, often as polygons).",
    maplibreTypes: ["fill", "line"],
    Icon: MdHexagon,
  },
  circle: {
    id: "circle",
    label: "Point",
    description: "Point features styled as MapLibre circle layers.",
    maplibreTypes: ["circle"],
    Icon: MdBubbleChart,
  },
  symbol: {
    id: "symbol",
    label: "Symbol",
    description: "Icons or text labels on the map.",
    maplibreTypes: ["symbol"],
    Icon: MdLabel,
  },
  heatmap: {
    id: "heatmap",
    label: "Heatmap",
    description: "Density visualization from point weights.",
    maplibreTypes: ["heatmap"],
    Icon: MdBlurOn,
  },
  cluster: {
    id: "cluster",
    label: "Cluster",
    description: "Aggregated point clusters at low zoom.",
    maplibreTypes: ["circle", "symbol"],
    Icon: MdGridOn,
  },
  "fill-extrusion": {
    id: "fill-extrusion",
    label: "3D Fill",
    description: "Extruded polygons with height.",
    maplibreTypes: ["fill-extrusion"],
    Icon: MdViewInAr,
  },
  unknown: {
    id: "unknown",
    label: "Unknown",
    description: "Geometry or render type not yet classified.",
    Icon: MdCategory,
  },
};

export function getMapLayerTypeMeta(type: string): MapLayerTypeMeta {
  if (type in MAP_LAYER_TYPE_META) {
    return MAP_LAYER_TYPE_META[type as MapLayerType];
  }
  return MAP_LAYER_TYPE_META.unknown;
}

/** MapLibre MVT feature type codes → our layer type ids. */
export function mapLayerTypeFromMvtGeometry(
  mvtType: 0 | 1 | 2 | 3 | number,
): MapLayerType {
  switch (mvtType) {
    case 1:
      return "point";
    case 2:
      return "line";
    case 3:
      return "polygon";
    default:
      return "unknown";
  }
}

/** Field names that indicate an H3 hex-cell layer (MVT still reports polygon). */
export function fieldsSuggestH3Layer(
  fields: Record<string, string> | undefined,
): boolean {
  if (!fields) return false;
  return Object.keys(fields).some(
    (key) =>
      /^(h3|h3_cell|hex_id|hexid|hex\d+(?:_id)?|cell_index|h3_index|h3index)$/i.test(
        key,
      ) ||
      // Prefixed/suffixed variants: foo_h3, hex7_id, cell_index_bar, etc.
      /(^|_)(h3|hex_id|hex\d+|cell_index)(_|$)/i.test(key),
  );
}

/**
 * Promote a polygon layer to `h3` when its schema looks like hex cells.
 * MVT geometry alone cannot distinguish H3 from admin polygons.
 */
export function refineLayerType(
  type: MapLayerType,
  fields: Record<string, string> | undefined,
): MapLayerType {
  if (type === "polygon" && fieldsSuggestH3Layer(fields)) return "h3";
  return type;
}
