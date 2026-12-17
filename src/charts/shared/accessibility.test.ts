import { expect, test } from "vitest";
import { chartAriaProps, describeChart } from "./accessibility";

test("a description names the chart, its axes and its series", () => {
  expect(
    describeChart({ kind: "Line chart", subject: "Rainfall (mm)", by: "Year", items: ["Baseline", "2050"] }),
  ).toBe("Line chart of Rainfall (mm) by Year. 2 series: Baseline, 2050.");
});

test("a description leaves out an axis title that is not set, and uses the singular for one item", () => {
  expect(describeChart({ kind: "Donut chart", items: ["Flood 40%"], noun: ["slice", "slices"] })).toBe(
    "Donut chart. 1 slice: Flood 40%.",
  );
});

test("a long list of names is cut with a count of the rest", () => {
  const items = ["a", "b", "c", "d", "e", "f", "g"];
  expect(describeChart({ kind: "Bar chart", items })).toBe("Bar chart. 7 series: a, b, c, d, e and 2 more.");
});

test("a chart with nothing to draw says so, and detail is added last", () => {
  expect(describeChart({ kind: "Histogram", items: [] })).toBe("Histogram. No data.");
  expect(describeChart({ kind: "Bar chart", items: ["A"], detail: "12 categories" })).toBe(
    "Bar chart. 1 series: A. 12 categories.",
  );
});

test("the wrapper props mark one image with its label", () => {
  expect(chartAriaProps("x")).toEqual({ role: "img", "aria-label": "x" });
});
