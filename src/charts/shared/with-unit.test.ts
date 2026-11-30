import { expect, test } from "vitest";
import { withUnit } from "./chart-style";

test("withUnit appends the unit unless the title already mentions it", () => {
  expect(withUnit("Depth", "m")).toBe("Depth (m)");
  expect(withUnit("Depth (m)", "m")).toBe("Depth (m)");
  expect(withUnit("Rainfall", "m")).toBe("Rainfall (m)");
  expect(withUnit("Share of items", "%")).toBe("Share of items (%)");
  expect(withUnit("% of values", "%")).toBe("% of values");
  expect(withUnit("Density (%)", "%")).toBe("Density (%)");
  expect(withUnit("Heat days (days)", "days")).toBe("Heat days (days)");
  expect(withUnit("Heat", "K days")).toBe("Heat (K days)");
});

test("withUnit handles a missing title or unit", () => {
  expect(withUnit(undefined, "m")).toBe("(m)");
  expect(withUnit("Title", undefined)).toBe("Title");
  expect(withUnit(undefined, undefined)).toBeUndefined();
});
