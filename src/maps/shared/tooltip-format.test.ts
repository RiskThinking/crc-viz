import { expect, test } from "vitest";
import { formatTooltipArea, formatTooltipCoordinate, isTooltipAreaKey } from "./tooltip-format";

test("area keys are recognised by their exact name", () => {
  for (const key of ["impacted_area_m2", "area_in_meters", "AreaInSquareMeters", "area"]) expect(isTooltipAreaKey(key)).toBe(true);
  expect(isTooltipAreaKey("Area")).toBe(false);
  expect(isTooltipAreaKey("area_km2")).toBe(false);
});

test("an area is rounded, grouped and given its unit", () => {
  expect(formatTooltipArea(1234567.6)).toBe("1,234,568 m²");
  expect(formatTooltipArea("42")).toBe("42 m²");
});

test("a coordinate has five decimals and a degree sign", () => {
  expect(formatTooltipCoordinate(49.28273)).toBe("49.28273°");
  expect(formatTooltipCoordinate("-123.1207")).toBe("-123.12070°");
});

test("a value that is not a number is shown as it is", () => {
  expect(formatTooltipArea("n/a")).toBe("n/a");
  expect(formatTooltipCoordinate("n/a")).toBe("n/a");
  expect(formatTooltipArea(Number.NaN)).toBe("NaN");
});
