// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { stubLayout } from "../../test/dom";
import { RidgelineChart } from "./ridgeline-chart";

beforeEach(() => stubLayout());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const series = [
  { id: "a", label: "Baseline", values: [1, 2, 3, 4, 5, 6, 7, 8] },
  { id: "b", label: "2050", values: [3, 4, 5, 6, 7, 8, 9, 10] },
];

test("the chart is an image that names its rows", () => {
  const { container } = render(<RidgelineChart series={series} xTitle="Rainfall" />);
  const svg = container.querySelector("svg");
  expect(svg?.getAttribute("role")).toBe("img");
  expect(svg?.getAttribute("aria-label")).toBe("Ridgeline chart of Rainfall. 2 rows: Baseline, 2050.");
});

test("ariaLabel replaces the summary", () => {
  const { container } = render(<RidgelineChart series={series} ariaLabel="Rainfall by scenario" />);
  expect(container.querySelector("svg")?.getAttribute("aria-label")).toBe("Rainfall by scenario");
});

test("a row with no real values is drawn, and named, without throwing", () => {
  const { container } = render(
    <RidgelineChart series={[...series, { id: "c", label: "Empty", values: [null, undefined, Number.NaN] }]} />,
  );
  expect(container.querySelector("svg")?.getAttribute("aria-label")).toContain("3 rows: Baseline, 2050, Empty");
});
