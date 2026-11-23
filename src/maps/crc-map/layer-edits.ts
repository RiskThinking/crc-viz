import { rgb } from "d3-color";
import {
  CLIMATE_RISK_COLOURS,
  crcRiskRuleFor,
  visKeyTitleUnit,
} from "./crc-defaults";
import type { LegendScaleKind, MapLayer } from "./types";

export type FillMode = "none" | "solid" | "gradient";
export type StrokeMode = "none" | "solid";

/**
 * What the Settings panel changes on one layer. Every field is optional: unset
 * fields keep the layer's computed (or `layers` prop) value.
 */
export type LayerEdit = {
  /** Display name in the Layers / Settings lists. */
  name?: string;
  /** Fill (polygon, hexagon, point) or colour (line) mode. */
  fillMode?: FillMode;
  strokeMode?: StrokeMode;
  fillColor?: string;
  strokeColor?: string;
  strokeWidth?: number;
  /** Field driving the "By key" fill. */
  visKey?: string;
  /** Legend and tooltip label for the By key field. */
  metricLabel?: string;
  /** Unit shown after the label and with tooltip values. */
  metricUnit?: string;
  schemeId?: string;
  colorScheme?: readonly string[];
  /** Point layers: fixed pixel radius, or a numeric field to scale by. */
  radius?: number | string;
  visible?: boolean;
};

export type LayerEdits = Record<string, LayerEdit>;

/** Coordinate fields: numeric, but never a value to colour or size by. */
const COORDINATE_KEY = /^(lat|latitude|lon|lng|long|longitude)$/i;

export const numericFields = (layer: MapLayer): string[] =>
  Object.entries(layer.fields ?? {})
    .filter(
      ([key, type]) =>
        /number|int|float|double/i.test(type) && !COORDINATE_KEY.test(key),
    )
    .map(([key]) => key)
    .sort((a, b) => a.localeCompare(b));

/** Numeric fields that make sense as a colour ramp (no ids or indexes). */
export const rampFields = (layer: MapLayer): string[] =>
  numericFields(layer).filter((key) => !/id|index/i.test(key));

export const layerName = (layer: MapLayer, edit?: LayerEdit): string =>
  edit?.name?.trim() || layer.id;

export function fillModeOf(layer: MapLayer): FillMode {
  if (layer.kind === "line") return layer.visKey ? "gradient" : "solid";
  if (layer.visKey) return "gradient";
  return layer.flatFill ? "solid" : "none";
}

export const strokeModeOf = (layer: MapLayer): StrokeMode =>
  (layer.strokeWidth ?? 1) > 0 ? "solid" : "none";

/** The layer with the panel's edits applied, ready to paint. */
export function applyEdit(
  layer: MapLayer,
  edit?: LayerEdit,
  crcData = true,
  declaredScale?: LegendScaleKind,
): MapLayer {
  if (!edit) return layer;
  const out: MapLayer = { ...layer };
  if (edit.visible !== undefined) out.visible = edit.visible;
  if (edit.fillColor) out.fillColor = edit.fillColor;
  if (edit.strokeColor) out.strokeColor = edit.strokeColor;
  if (edit.strokeWidth !== undefined) out.strokeWidth = edit.strokeWidth;
  if (edit.colorScheme) out.colorScheme = edit.colorScheme;
  if (edit.radius !== undefined) out.radius = edit.radius;

  const mode = edit.fillMode ?? fillModeOf(layer);
  if (mode === "gradient") {
    const key = edit.visKey ?? layer.visKey ?? rampFields(layer)[0];
    if (key) {
      out.visKey = key;
      out.flatFill = undefined;
      if (key !== layer.visKey) {
        const known = visKeyTitleUnit(key, layer.fieldInfo, layer.nameHints);
        out.title = known.title;
        out.unit = known.unit;
        if (!edit.colorScheme && known.colorScheme) {
          out.colorScheme = known.colorScheme;
        }
        out.percent = undefined;
        out.min = undefined;
        out.max = undefined;
        out.legendScale = "linear";
        // A CRC risk score (dcr_score, cvar_*, expected_impact, ...) keeps its
        // own title, ramp and 0–100% equal-interval styling, as in the defaults.
        const risk = crcData ? crcRiskRuleFor(key) : undefined;
        if (risk) {
          out.title = risk.title(key);
          out.unit = risk.unit;
          if (!edit.colorScheme) out.colorScheme = risk.colorScheme;
          out.legendScale = risk.legendScale;
          out.percent = risk.percent;
          out.min = risk.min;
          out.max = risk.max;
        }
        // A legend scale the layer sets itself (`layers` prop) outranks both.
        if (declaredScale) out.legendScale = declaredScale;
      }
    }
  } else if (edit.fillMode) {
    out.visKey = undefined;
    out.flatFill = mode === "solid";
  }

  if (out.visKey) {
    if (edit.metricLabel !== undefined)
      out.title = edit.metricLabel.trim() || undefined;
    if (edit.metricUnit !== undefined) {
      out.unit = edit.metricUnit.trim() || undefined;
      // The edit outranks a unit declared in fieldInfo.
      out.fieldInfo = {
        ...out.fieldInfo,
        [out.visKey]: { ...out.fieldInfo?.[out.visKey], unit: out.unit ?? "" },
      };
      out.percent = out.unit ? false : out.percent;
    }
  }

  if (edit.strokeMode === "none") out.strokeWidth = 0;
  else if (edit.strokeMode === "solid" && !(out.strokeWidth! > 0)) {
    out.strokeWidth = edit.strokeWidth ?? 1;
  }
  return out;
}

const GENERIC_ACCENT = "#404040";

/** Representative paint colour, for the Layers checkboxes. */
export function layerAccent(layer: MapLayer): string {
  const ramp =
    typeof layer.colorScheme === "string"
      ? [layer.colorScheme]
      : (layer.colorScheme ?? CLIMATE_RISK_COLOURS);
  const strokeOnly =
    layer.strokeWidth === 0
      ? GENERIC_ACCENT
      : layer.strokeColor || GENERIC_ACCENT;
  if (layer.kind === "line") {
    return layer.visKey
      ? (ramp[Math.min(3, ramp.length - 1)] ?? GENERIC_ACCENT)
      : layer.strokeColor || GENERIC_ACCENT;
  }
  if (layer.visKey) return ramp[Math.min(3, ramp.length - 1)] ?? GENERIC_ACCENT;
  return fillModeOf(layer) === "solid"
    ? layer.fillColor || GENERIC_ACCENT
    : strokeOnly;
}

/** `#rrggbb` for `<input type="color">`; anything it cannot parse becomes black. */
export function toHex(colour: string | undefined): string {
  const c = rgb(colour ?? "#000000");
  return Number.isFinite(c.r) ? c.formatHex() : "#000000";
}
