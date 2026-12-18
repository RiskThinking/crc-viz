import { describe, expect, it } from "vitest";
import { hazardFor } from "./crc-defaults";
import { toFeatureCollectionLazy } from "./data";
import { h3PolygonWith, h3ToHex, loadH3 } from "./h3";

// A valid resolution 9 cell (San Francisco), as a hex string.
const HEX = "8928308280fffff";
const records = [{ hex_id: HEX, value: 3 }, { lat: 10, lon: 20, value: 1 }, { value: 9 }];

describe("toFeatureCollectionLazy", () => {
  it("places an H3 record by its cell polygon", async () => {
    const fc = await toFeatureCollectionLazy(records);
    expect(fc.features[0].geometry).toEqual(h3PolygonWith(await loadH3(), HEX));
    expect(fc.features[0].geometry.type).toBe("Polygon");
  });

  it("places lat/lon records as points and drops records with no place", async () => {
    const fc = await toFeatureCollectionLazy(records);
    expect(fc.features).toHaveLength(2);
    expect(fc.features[1].geometry).toEqual({ type: "Point", coordinates: [20, 10] });
  });

  it("works for data without H3 indices", async () => {
    const fc = await toFeatureCollectionLazy([{ lat: 1, lon: 2 }]);
    expect(fc.features).toHaveLength(1);
  });

  it("leaves out a record whose H3 index is invalid", async () => {
    const fc = await toFeatureCollectionLazy([{ hex_id: "nope", value: 1 }]);
    expect(fc.features).toHaveLength(0);
  });
});

describe("h3ToHex", () => {
  it("accepts a hex string and rejects a non-cell", () => {
    expect(h3ToHex(HEX)).toBe(HEX);
    expect(h3ToHex("nope")).toBeNull();
    expect(h3ToHex(0)).toBeNull();
  });
});

describe("hazardFor", () => {
  it("matches exact semantics, exact id, and prefers the longest id pattern", () => {
    expect(hazardFor("annual count of frost days")?.id).toBe("frost_days");
    expect(hazardFor(undefined, "fwi")?.id).toBe("fwi");
    expect(hazardFor(undefined, "dtrmax_2050")?.id).toBe("dtrmax");
    expect(hazardFor(undefined, "dtr_2050")?.id).toBe("dtr");
    expect(hazardFor(undefined, "unknown_field")).toBeUndefined();
  });

  it("picks the first hazard in the table when several names are exact ids", () => {
    // `at` comes before `bui` in the table, whichever order the names are given in.
    expect(hazardFor(undefined, "bui", "at")?.id).toBe("at");
    expect(hazardFor(undefined, "at", "bui")?.id).toBe("at");
  });
});
