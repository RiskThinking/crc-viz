import { describe, expect, it } from "vitest";
import { fillModeOf } from "./layer-edits";
import { defaultsFor, mergeLayers } from "./layers";
import { buildMapLibreLayers } from "./paint";
import type { MapLayer } from "./types";

const polygon = (extra: Partial<MapLayer> = {}): MapLayer =>
  ({
    id: "areas",
    kind: "polygon",
    ...defaultsFor("polygon"),
    ...extra,
  }) as MapLayer;

const merge = (layer: MapLayer, override: object) =>
  mergeLayers([layer], [{ id: layer.id, ...override }])[0];

const fillPaint = (
  layer: MapLayer,
  range = null as null | { min: number; max: number },
) =>
  buildMapLibreLayers("src", layer, range).find((l) => l.type === "fill")
    ?.paint as Record<string, unknown>;

describe("fill mode", () => {
  it("is outline-only by default (no visKey, no explicit colour)", () => {
    const layer = merge(polygon(), {});
    expect(fillModeOf(layer)).toBe("none");
    expect(fillPaint(layer)["fill-opacity"]).toBe(0);
  });

  it("is solid when the caller sets fillColor without a visKey", () => {
    const layer = merge(polygon(), { fillColor: "#ff0000" });
    expect(fillModeOf(layer)).toBe("solid");
    expect(fillPaint(layer)["fill-color"]).toBe("#ff0000");
    expect(fillPaint(layer)["fill-opacity"]).toBeGreaterThan(0);
  });

  it("respects an explicit flatFill: false", () => {
    const layer = merge(polygon(), { fillColor: "#ff0000", flatFill: false });
    expect(fillModeOf(layer)).toBe("none");
    expect(fillPaint(layer)["fill-opacity"]).toBe(0);
  });

  it("stays a gradient when a visKey is set", () => {
    const layer = merge(polygon(), { visKey: "depth", fillColor: "#ff0000" });
    expect(fillModeOf(layer)).toBe("gradient");
    expect(layer.flatFill).toBeUndefined();
  });

  it("falls back to a solid fill when an id-like visKey is dropped", () => {
    const layer = merge(polygon(), { visKey: "site_id" });
    expect(layer.visKey).toBeUndefined();
    expect(fillModeOf(layer)).toBe("solid");
  });
});

describe("features without a visKey value", () => {
  it("are filtered out of the map", () => {
    const layers = buildMapLibreLayers("src", polygon({ visKey: "depth" }), {
      min: 0,
      max: 10,
    });
    const filter = layers.find((l) => l.type === "fill")?.filter as unknown[];
    expect(JSON.stringify(filter)).toContain('"to-number"');
    expect(JSON.stringify(filter)).toContain("depth");
  });
});
