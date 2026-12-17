import { describe, expect, test } from "vitest";
import {
  confidenceStyle,
  contrastPointColours,
  darken,
  defaultsFor,
  isIdKey,
  mergeLayers,
  sortLayers,
  usesSizeLegend,
} from "./layers";
import type { MapLayer } from "./types";

const layer = (id: string, kind: MapLayer["kind"], rest: Partial<MapLayer> = {}): MapLayer => ({ id, kind, ...rest });
const ids = (layers: MapLayer[]) => layers.map((l) => l.id);

describe("sortLayers", () => {
  const layers = [layer("pts", "point"), layer("area", "polygon"), layer("road", "line"), layer("hex", "h3")];

  test("draws large areas underneath and small marks on top", () => {
    expect(ids(sortLayers(layers))).toEqual(["area", "hex", "road", "pts"]);
  });

  test("a layer's order outranks its kind", () => {
    expect(ids(sortLayers([layer("a", "point", { order: -1 }), layer("b", "polygon")]))).toEqual(["a", "b"]);
  });

  test("layerOrder lists ids bottom to top, and unlisted layers go beneath them", () => {
    expect(ids(sortLayers(layers, ["area", "pts"]))).toEqual(["hex", "road", "area", "pts"]);
    expect(ids(sortLayers(layers, ["pts", "area"]))).toEqual(["hex", "road", "pts", "area"]);
  });

  test("is stable for layers of equal rank, and does not change its input", () => {
    const same = [layer("a", "point"), layer("b", "point"), layer("c", "point")];
    expect(ids(sortLayers(same))).toEqual(["a", "b", "c"]);
    sortLayers(layers);
    expect(ids(layers)).toEqual(["pts", "area", "road", "hex"]);
  });
});

describe("isIdKey", () => {
  test("reads identifier-like keys as ids", () => {
    for (const key of ["id", "ID", "OGC_FID", "shapeID", "geoid10", "building_id", "ids"]) expect(isIdKey(key)).toBe(true);
  });

  test("matches words, not substrings", () => {
    for (const key of ["confidence", "width", "valid", "depth", "flood_depth"]) expect(isIdKey(key)).toBe(false);
  });
});

describe("mergeLayers", () => {
  const base = [layer("a", "polygon", { fillColor: "#111111", visKey: "depth", title: "Depth" })];

  test("an override replaces only the fields it sets", () => {
    const [merged] = mergeLayers(base, [{ id: "a", fillColor: "#222222", title: undefined }]);
    expect(merged.fillColor).toBe("#222222");
    expect(merged.title).toBe("Depth");
  });

  test("a layer with no override, and an override for an unknown id, change nothing", () => {
    expect(mergeLayers(base, [{ id: "zzz", fillColor: "#222222" }])).toEqual(base);
    expect(mergeLayers(base)[0]).toBe(base[0]);
  });

  test("a fillColor with no visKey asks for a solid fill", () => {
    const [merged] = mergeLayers([layer("a", "polygon")], [{ id: "a", fillColor: "#222222" }]);
    expect(merged.flatFill).toBe(true);
  });

  test("an id-like visKey is never used to colour", () => {
    const [merged] = mergeLayers([layer("a", "polygon")], [{ id: "a", visKey: "geoid10" }]);
    expect(merged.visKey).toBeUndefined();
    expect(merged.flatFill).toBe(true);
  });

  test("a risk score as visKey is a fraction shown as a percent, only for CRC data", () => {
    expect(mergeLayers([layer("a", "polygon")], [{ id: "a", visKey: "dcr_score" }])[0].percent).toBe(true);
    expect(mergeLayers([layer("a", "polygon")], [{ id: "a", visKey: "dcr_score" }], false)[0].percent).toBeUndefined();
  });
});

describe("defaultsFor", () => {
  test("lines draw in their fill colour, 2px wide and opaque", () => {
    const line = defaultsFor("line");
    expect(line).toMatchObject({ fillOpacity: 1, strokeWidth: 2, visible: true });
    expect(line.strokeColor).toBe(line.fillColor);
  });

  test("only points get a radius", () => {
    expect(defaultsFor("point").radius).toBe(4);
    expect(defaultsFor("polygon").radius).toBeUndefined();
  });
});

describe("confidence", () => {
  test("a point layer sizes by its first numeric confidence field, in natural order", () => {
    const fields = { confidence_10: "Number", confidence_2: "Number", confidence_label: "String" };
    expect(confidenceStyle(fields, "point").visKey).toBe("confidence_2");
    expect(confidenceStyle(fields, "polygon")).toEqual({});
  });

  test("only points with a confidence key use the size legend", () => {
    expect(usesSizeLegend(layer("p", "point", { visKey: "confidence" }))).toBe(true);
    expect(usesSizeLegend(layer("p", "point", { visKey: "depth" }))).toBe(false);
    expect(usesSizeLegend(layer("p", "polygon", { visKey: "confidence" }))).toBe(false);
  });
});

describe("darken", () => {
  test("darkens a #rrggbb colour and leaves other formats alone", () => {
    expect(darken("#ffffff", 0.5)).toBe("#808080");
    expect(darken("#000000")).toBe("#000000");
    expect(darken("red")).toBe("red");
    expect(darken("rgb(1,2,3)")).toBe("rgb(1,2,3)");
  });
});

describe("contrastPointColours", () => {
  const points = layer("pts", "point");

  test("keeps the point colours when no other layer has a colour", () => {
    const layers = [points, layer("area", "polygon")];
    expect(contrastPointColours(layers)).toBe(layers);
  });

  test("gives points a colour away from the hues the other layers use", () => {
    const red = layer("area", "polygon", { visKey: "depth", colorScheme: ["#ff0000", "#cc0000"] });
    const [, recoloured] = contrastPointColours([red, points]);
    expect(recoloured.fillColor).toBeTruthy();
    expect(recoloured.fillColor).not.toBe("#ff0000");
  });

  test("grays have no hue and are ignored", () => {
    const gray = layer("area", "polygon", { visKey: "depth", colorScheme: ["#888888", "#999999"] });
    const layers = [gray, points];
    expect(contrastPointColours(layers)).toBe(layers);
  });
});
