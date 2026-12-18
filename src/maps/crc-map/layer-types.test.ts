import { describe, expect, test } from "vitest";
import { fieldsSuggestH3Layer, getMapLayerTypeMeta, MAP_LAYER_TYPE_META, mapLayerTypeFromMvtGeometry, refineLayerType } from "./layer-types";

test("MVT geometry codes map to layer types", () => {
  expect(mapLayerTypeFromMvtGeometry(1)).toBe("point");
  expect(mapLayerTypeFromMvtGeometry(2)).toBe("line");
  expect(mapLayerTypeFromMvtGeometry(3)).toBe("polygon");
  expect(mapLayerTypeFromMvtGeometry(0)).toBe("unknown");
  expect(mapLayerTypeFromMvtGeometry(9)).toBe("unknown");
});

test("an unknown type name gets the unknown type's description", () => {
  expect(getMapLayerTypeMeta("polygon")).toBe(MAP_LAYER_TYPE_META.polygon);
  expect(getMapLayerTypeMeta("nonsense")).toBe(MAP_LAYER_TYPE_META.unknown);
});

describe("hex-cell schemas", () => {
  test("fields named like an H3 index suggest hex cells", () => {
    for (const key of ["h3", "h3_cell", "H3_Index", "hex_id", "hex7", "hex7_id", "cell_index", "risk_h3", "hex_id_v2"]) {
      expect(fieldsSuggestH3Layer({ [key]: "String" })).toBe(true);
    }
  });

  test("other fields do not", () => {
    for (const key of ["name", "shape_id", "hexagon", "depth", "ach3", "h30"]) {
      expect(fieldsSuggestH3Layer({ [key]: "String" })).toBe(false);
    }
    expect(fieldsSuggestH3Layer(undefined)).toBe(false);
    expect(fieldsSuggestH3Layer({})).toBe(false);
  });

  test("only a polygon layer is promoted to h3", () => {
    const hex = { hex_id: "String" };
    expect(refineLayerType("polygon", hex)).toBe("h3");
    expect(refineLayerType("point", hex)).toBe("point");
    expect(refineLayerType("polygon", { name: "String" })).toBe("polygon");
  });
});
