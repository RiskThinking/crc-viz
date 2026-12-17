import { describe, expect, test } from "vitest";
import { applyEdit, fillModeOf, layerAccent, layerName, numericFields, rampFields, strokeModeOf, toHex } from "./layer-edits";
import type { MapLayer } from "./types";

const poly = (rest: Partial<MapLayer> = {}): MapLayer => ({ id: "p", kind: "polygon", ...rest });

describe("fillModeOf", () => {
  test("a key makes a gradient, a flat fill a solid, and nothing no fill", () => {
    expect(fillModeOf(poly({ visKey: "depth" }))).toBe("gradient");
    expect(fillModeOf(poly({ flatFill: true }))).toBe("solid");
    expect(fillModeOf(poly())).toBe("none");
  });

  test("a line is always drawn: a gradient with a key, else solid", () => {
    expect(fillModeOf({ id: "l", kind: "line", visKey: "depth" })).toBe("gradient");
    expect(fillModeOf({ id: "l", kind: "line" })).toBe("solid");
  });
});

test("a stroke is on unless its width is 0", () => {
  expect(strokeModeOf(poly())).toBe("solid");
  expect(strokeModeOf(poly({ strokeWidth: 0 }))).toBe("none");
});

describe("fields", () => {
  const layer = poly({ fields: { depth: "Number", geoid: "Number", row_index: "Integer", lat: "Number", name: "String", b_value: "Float" } });

  test("numericFields lists numeric fields, sorted, without coordinates", () => {
    expect(numericFields(layer)).toEqual(["b_value", "depth", "geoid", "row_index"]);
  });

  test("rampFields also drops ids and indexes", () => {
    expect(rampFields(layer)).toEqual(["b_value", "depth"]);
  });
});

test("a layer's name is its trimmed edit, else its id", () => {
  expect(layerName(poly())).toBe("p");
  expect(layerName(poly(), { name: "  Flood  " })).toBe("Flood");
  expect(layerName(poly(), { name: "   " })).toBe("p");
});

describe("applyEdit", () => {
  test("returns the layer itself when nothing is edited", () => {
    const layer = poly();
    expect(applyEdit(layer, undefined)).toBe(layer);
  });

  test("copies simple edits and does not change the layer", () => {
    const layer = poly({ fillColor: "#111111" });
    const out = applyEdit(layer, { fillColor: "#222222", strokeColor: "#333333", strokeWidth: 3, visible: false, radius: 9 });
    expect(out).toMatchObject({ fillColor: "#222222", strokeColor: "#333333", strokeWidth: 3, visible: false, radius: 9 });
    expect(layer.fillColor).toBe("#111111");
  });

  test("a solid fill mode clears the key, and no fill clears the flat fill", () => {
    expect(applyEdit(poly({ visKey: "depth" }), { fillMode: "solid" })).toMatchObject({ visKey: undefined, flatFill: true });
    expect(applyEdit(poly({ flatFill: true }), { fillMode: "none" })).toMatchObject({ visKey: undefined, flatFill: false });
  });

  test("a gradient takes the chosen field, else the first ramp field", () => {
    const layer = poly({ fields: { b: "Number", a: "Number", id: "Number" } });
    expect(applyEdit(layer, { fillMode: "gradient", visKey: "b" }).visKey).toBe("b");
    const out = applyEdit(layer, { fillMode: "gradient" });
    expect(out.visKey).toBe("a");
    expect(out.flatFill).toBeUndefined();
    expect(out.legendScale).toBe("linear");
  });

  test("a CRC risk score keeps its own percent styling, but not for other data", () => {
    const layer = poly({ fields: { dcr_score: "Number" } });
    expect(applyEdit(layer, { fillMode: "gradient", visKey: "dcr_score" }).percent).toBe(true);
    expect(applyEdit(layer, { fillMode: "gradient", visKey: "dcr_score" }, false).percent).toBeUndefined();
  });

  test("a legend scale the layer declares outranks the default", () => {
    const layer = poly({ fields: { depth: "Number" } });
    expect(applyEdit(layer, { fillMode: "gradient", visKey: "depth" }, true, "equal-interval").legendScale).toBe("equal-interval");
  });

  test("a label and a unit edit the legend of a coloured layer, and the unit outranks fieldInfo", () => {
    const layer = poly({ visKey: "depth", fieldInfo: { depth: { unit: "m" } } });
    const out = applyEdit(layer, { metricLabel: " Flood depth ", metricUnit: "cm" });
    expect(out).toMatchObject({ title: "Flood depth", unit: "cm" });
    expect(out.fieldInfo?.depth.unit).toBe("cm");
    expect(applyEdit(layer, { metricLabel: "  " }).title).toBeUndefined();
  });

  test("a label edit is ignored on a layer with no key", () => {
    expect(applyEdit(poly(), { metricLabel: "x" }).title).toBeUndefined();
  });

  test("a stroke mode of none sets the width to 0, and solid restores a visible one", () => {
    expect(applyEdit(poly({ strokeWidth: 2 }), { strokeMode: "none" }).strokeWidth).toBe(0);
    expect(applyEdit(poly({ strokeWidth: 0 }), { strokeMode: "solid" }).strokeWidth).toBe(1);
    expect(applyEdit(poly({ strokeWidth: 0 }), { strokeMode: "solid", strokeWidth: 4 }).strokeWidth).toBe(4);
    expect(applyEdit(poly({ strokeWidth: 3 }), { strokeMode: "solid" }).strokeWidth).toBe(3);
  });
});

describe("layerAccent", () => {
  test("a solid layer shows its fill, a stroke-only one its stroke, a hidden stroke a gray", () => {
    expect(layerAccent(poly({ flatFill: true, fillColor: "#112233" }))).toBe("#112233");
    expect(layerAccent(poly({ strokeColor: "#445566" }))).toBe("#445566");
    expect(layerAccent(poly({ strokeWidth: 0 }))).toBe("#404040");
  });

  test("a coloured layer shows a stop of its ramp", () => {
    expect(layerAccent(poly({ visKey: "depth", colorScheme: ["#a", "#b", "#c", "#d", "#e"] }))).toBe("#d");
    expect(layerAccent(poly({ visKey: "depth", colorScheme: ["#a", "#b"] }))).toBe("#b");
  });

  test("a line shows its stroke, or its ramp when it is coloured by a key", () => {
    expect(layerAccent({ id: "l", kind: "line", strokeColor: "#778899" })).toBe("#778899");
  });
});

test("toHex gives #rrggbb for a colour input, and black for what it cannot parse", () => {
  expect(toHex("rgb(255, 0, 0)")).toBe("#ff0000");
  expect(toHex("#abc")).toBe("#aabbcc");
  expect(toHex(undefined)).toBe("#000000");
  expect(toHex("not a colour")).toBe("#000000");
});
