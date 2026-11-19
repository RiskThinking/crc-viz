import { rgb } from "d3-color";
import type {
  ExpressionSpecification,
  FilterSpecification,
  LayerSpecification,
} from "maplibre-gl";
import { CLIMATE_RISK_COLOURS } from "./crc-defaults";
import { PIN_PREFIX, pinStops } from "./cluster-pins";
import { LAYER_PROP } from "./data";
import { DEFAULT_STROKE, usesSizeLegend } from "./layers";
import { fillModeOf } from "./layer-edits";
import { isEqualInterval, legendScaleOf, type MapLayer } from "./types";

const NO_VALUE = -1e29;

export function colourRamp(
  visKey: string,
  colours: readonly string[],
  min: number,
  max: number,
): ExpressionSpecification {
  const span = max - min || 1;
  const stops = colours.flatMap((c, i) => [
    min + (span * i) / Math.max(1, colours.length - 1),
    c,
  ]);
  return [
    "interpolate",
    ["linear"],
    ["to-number", ["get", visKey], min],
    ...stops,
  ] as unknown as ExpressionSpecification;
}

/** Equal-interval classes: equal-width bins over [min, max], one per colour. */
export function colourSteps(
  visKey: string,
  colours: readonly string[],
  min: number,
  max: number,
): ExpressionSpecification {
  const span = max - min || 1;
  const stops = colours
    .slice(1)
    .flatMap((c, i) => [min + (span * (i + 1)) / colours.length, c]);
  return [
    "step",
    ["to-number", ["get", visKey], min],
    colours[0],
    ...stops,
  ] as unknown as ExpressionSpecification;
}

/**
 * Colour the fill ramp gives `value`: the same even stops and linear RGB
 * blend as `colourRamp`, so a tooltip swatch matches the hexagon it describes.
 */
export function colourAtValue(
  value: number,
  min: number,
  max: number,
  colours: readonly string[],
  equalInterval = false,
): string | null {
  if (!Number.isFinite(value) || colours.length === 0) return null;
  const last = colours.length - 1;
  if (equalInterval) {
    const bin =
      max > min
        ? Math.floor(((value - min) / (max - min)) * colours.length)
        : last;
    return colours[Math.max(0, Math.min(last, bin))];
  }
  if (last === 0 || !(max > min)) return colours[last];
  const scaled = Math.max(0, Math.min(1, (value - min) / (max - min))) * last;
  const i = Math.min(Math.floor(scaled), last - 1);
  const t = scaled - i;
  const a = rgb(colours[i]);
  const b = rgb(colours[i + 1]);
  const ch = (x: number, y: number) => Math.round(x + (y - x) * t);
  return rgb(ch(a.r, b.r), ch(a.g, b.g), ch(a.b, b.b)).formatHex();
}

/** Point radius range in pixels for size-by-value layers (and their legend). */
export const POINT_RADIUS = { min: 3, max: 10 } as const;

export function layerColours(layer: MapLayer): readonly string[] | null {
  if (!layer.visKey || usesSizeLegend(layer)) return null;
  if (typeof layer.colorScheme === "string") return [layer.colorScheme];
  return layer.colorScheme ?? CLIMATE_RISK_COLOURS;
}

/** MapLibre layers for one archive layer. `range` is the visKey extent. */
export function buildMapLibreLayers(
  sourceId: string,
  layer: MapLayer,
  range: { min: number; max: number } | null,
  /** Vector-tile source (layer = source-layer) or GeoJSON (layer = stamped property). */
  vector = true,
): LayerSpecification[] {
  const colours = layerColours(layer);
  const ramp =
    layer.visKey && colours && range
      ? (isEqualInterval(legendScaleOf(layer)) ? colourSteps : colourRamp)(
          layer.visKey,
          colours,
          range.min,
          range.max,
        )
      : null;
  const base = {
    source: sourceId,
    ...(vector ? { "source-layer": layer.id } : {}),
    layout: { visibility: layer.visible === false ? "none" : "visible" },
  } as const;
  const conditions: ExpressionSpecification[] = [];
  if (!vector) {
    conditions.push([
      "==",
      ["get", LAYER_PROP],
      layer.id,
    ] as ExpressionSpecification);
  }
  const hasValue = layer.visKey
    ? ([
        ">",
        ["to-number", ["get", layer.visKey], NO_VALUE],
        NO_VALUE / 2,
      ] as ExpressionSpecification)
    : undefined;
  if (hasValue) conditions.push(hasValue);
  const filter = (
    conditions.length ? ["all", ...conditions] : undefined
  ) as FilterSpecification;
  // Only a visKey colours a layer. Without one the fill is transparent and the
  // geometry shows through its outline (polygons, points) or stroke (lines).
  const sized = usesSizeLegend(layer);
  const solid = fillModeOf(layer) === "solid";
  const coloured = Boolean(ramp) || solid || sized;
  const fill =
    ramp ?? (solid || sized ? (layer.fillColor ?? "#60a5fa") : "transparent");
  const fillOpacity = coloured ? (layer.fillOpacity ?? 0.7) : 0;

  // Clusters need a GeoJSON source; PMTiles layers draw as plain points.
  const type = vector && layer.type === "cluster" ? undefined : layer.type;
  if (layer.kind === "point" && type === "heatmap") {
    return [
      {
        ...base,
        id: `${layer.id}-heatmap`,
        type: "heatmap",
        ...(filter ? { filter } : {}),
        paint: {
          "heatmap-weight":
            layer.visKey && range
              ? ([
                  "interpolate",
                  ["linear"],
                  ["to-number", ["get", layer.visKey], range.min],
                  range.min,
                  0,
                  range.max,
                  1,
                ] as unknown as ExpressionSpecification)
              : 1,
          "heatmap-radius":
            layer.radius && typeof layer.radius === "number"
              ? layer.radius * 4
              : 20,
          "heatmap-opacity": layer.fillOpacity ?? 0.8,
        },
      },
    ];
  }
  if (layer.kind === "point" && type === "symbol") {
    return [
      {
        ...base,
        id: `${layer.id}-symbol`,
        type: "symbol",
        ...(filter ? { filter } : {}),
        layout: {
          ...base.layout,
          "text-field": [
            "to-string",
            ["coalesce", ["get", layer.labelKey ?? layer.visKey ?? "name"], ""],
          ],
          "text-size": 12,
          "text-allow-overlap": false,
        },
        paint: {
          "text-color": layer.fillColor ?? "#111",
          "text-halo-color": "#fff",
          "text-halo-width": 1.5,
        },
      } as LayerSpecification,
    ];
  }
  if (layer.kind === "point" && type === "cluster") {
    // Location pins as in Visual Eyes: a cluster is coloured by the average of
    // its members' visKey (the source sums it as `sum`), a lone point by its own.
    const flat = layer.fillColor ?? "#60a5fa";
    const own = ["to-number", ["get", layer.visKey ?? ""], 0];
    // Pre-aggregated centroids (countKey) carry their own value and count;
    // otherwise MapLibre clusters the points and the source sums the value.
    const countExpr = layer.countKey
      ? ["to-number", ["get", layer.countKey], 1]
      : ["coalesce", ["get", "point_count"], 1];
    const avg = layer.countKey
      ? own
      : [
          "case",
          ["has", "point_count"],
          ["/", ["to-number", ["get", "sum"], 0], ["get", "point_count"]],
          own,
        ];
    let colour: unknown = flat;
    if (layer.visKey && range && colours) {
      const span = range.max - range.min || 1;
      colour = [
        "step",
        avg,
        colours[0],
        ...colours
          .slice(1)
          .flatMap((c, i) => [
            range.min + (span * (i + 1)) / colours.length,
            c,
          ]),
      ];
    }
    const byCount = (pick: (s: (typeof pinStops)[number]) => unknown) => [
      "interpolate",
      ["linear"],
      countExpr,
      ...pinStops.flatMap((s) => [s.count, pick(s)]),
    ];
    return [
      {
        ...base,
        id: `${layer.id}-pin`,
        type: "symbol",
        // Pre-aggregated pins use the shared filter. MapLibre clusters have
        // neither `__layer` nor the visKey, so it would hide them: their source
        // already holds just this layer (hover recovers the id from it), and
        // only the missing-value check applies, to the unclustered points.
        ...(layer.countKey
          ? filter
            ? { filter }
            : {}
          : hasValue
            ? { filter: ["any", ["has", "point_count"], hasValue] }
            : {}),
        layout: {
          ...base.layout,
          "icon-image": [
            "concat",
            PIN_PREFIX,
            colour,
            "|",
            layer.countKey
              ? ["to-string", countExpr]
              : ["coalesce", ["get", "point_count_abbreviated"], "1"],
          ],
          "icon-anchor": "bottom",
          "icon-allow-overlap": true,
          "icon-size": byCount((s) => s.iconSize),
        },
        paint: {
          // Opaque unless the layer was given an opacity.
          "icon-opacity": layer.fillOpacity ?? 1,
        },
      } as unknown as LayerSpecification,
    ];
  }
  if (
    (layer.kind === "polygon" || layer.kind === "h3") &&
    type === "fill-extrusion"
  ) {
    const heightKey = layer.heightKey ?? layer.visKey;
    return [
      {
        ...base,
        id: `${layer.id}-extrusion`,
        type: "fill-extrusion",
        ...(filter ? { filter } : {}),
        paint: {
          "fill-extrusion-color": coloured
            ? fill
            : (layer.fillColor ?? "#60a5fa"),
          "fill-extrusion-height": heightKey
            ? ([
                "to-number",
                ["get", heightKey],
                0,
              ] as unknown as ExpressionSpecification)
            : 0,
          "fill-extrusion-opacity": layer.fillOpacity ?? 0.7,
        },
      } as LayerSpecification,
    ];
  }
  if (layer.kind === "point") {
    const radius =
      sized || typeof layer.radius === "string"
        ? ([
            "interpolate",
            ["linear"],
            [
              "to-number",
              [
                "get",
                sized ? (layer.visKey as string) : (layer.radius as string),
              ],
              0,
            ],
            range?.min ?? 0,
            POINT_RADIUS.min,
            range?.max ?? 1,
            POINT_RADIUS.max,
          ] as unknown as ExpressionSpecification)
        : (layer.radius ?? 4);
    return [
      {
        ...base,
        id: `${layer.id}-circle`,
        type: "circle",
        ...(filter ? { filter } : {}),
        paint: {
          "circle-color": fill,
          "circle-radius": radius,
          "circle-opacity": coloured ? (layer.fillOpacity ?? 0.8) : 0,
          "circle-stroke-color": layer.strokeColor ?? DEFAULT_STROKE,
          "circle-stroke-width": layer.strokeWidth ?? 1,
        },
      },
    ];
  }
  if (layer.kind === "line") {
    return [
      {
        ...base,
        id: `${layer.id}-line`,
        type: "line",
        ...(filter ? { filter } : {}),
        paint: {
          "line-color": ramp ?? layer.strokeColor ?? "#2563eb",
          "line-width": layer.strokeWidth ?? 2,
          "line-opacity": layer.fillOpacity ?? 1,
        },
      },
    ];
  }
  return [
    {
      ...base,
      id: `${layer.id}-fill`,
      type: "fill",
      ...(filter ? { filter } : {}),
      paint: { "fill-color": fill, "fill-opacity": fillOpacity },
    },
    {
      ...base,
      id: `${layer.id}-outline`,
      type: "line",
      ...(filter ? { filter } : {}),
      paint: {
        "line-color": layer.strokeColor ?? DEFAULT_STROKE,
        "line-width": layer.strokeWidth ?? 1,
      },
    },
  ];
}

/** Interactive MapLibre layer ids (hover target) for a layer. */
export const interactiveIds = (layer: MapLayer) =>
  layer.type === "heatmap"
    ? []
    : layer.type === "symbol"
      ? [`${layer.id}-symbol`]
      : layer.type === "cluster"
        ? [`${layer.id}-pin`]
        : layer.type === "fill-extrusion"
          ? [`${layer.id}-extrusion`]
          : layer.kind === "point"
            ? [`${layer.id}-circle`]
            : layer.kind === "line"
              ? [`${layer.id}-line`]
              : [`${layer.id}-fill`];
