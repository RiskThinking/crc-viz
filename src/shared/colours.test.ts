import { expect, test } from "vitest";
import * as charts from "../charts";
import * as maps from "../maps";

test("the risk, impact and hazard colours are exported from /charts and /maps, as the same values", () => {
  for (const name of ["CLIMATE_RISK_COLOURS", "IMPACT_CLIMATE_RISK_COLOURS", "HAZARD_COLOURS"] as const) {
    expect(charts[name]).toBeDefined();
    expect(maps[name]).toBe(charts[name]);
  }
  expect(charts.CLIMATE_RISK_COLOURS).toHaveLength(10);
  expect(charts.IMPACT_CLIMATE_RISK_COLOURS).toHaveLength(10);
  expect(Object.keys(charts.HAZARD_COLOURS)).toEqual(["default", "wind", "frostFreezeThaw", "cyclone", "heatFire"]);
  for (const ramp of Object.values(charts.HAZARD_COLOURS)) {
    expect(ramp).toHaveLength(7);
    for (const colour of ramp) expect(colour).toMatch(/^#[0-9a-f]{6}$/i);
  }
});
