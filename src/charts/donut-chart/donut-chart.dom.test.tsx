// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { stubLayout } from "../../test/dom";
import { DonutChart } from "./donut-chart";

// jsdom has no canvas, so Chart.js cannot draw the ring; what is tested is everything around it.
beforeEach(() => {
  stubLayout();
  vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// react-chartjs-2 gives its canvas a role of img too, so the ring's own image is the one with a name.
const ring = () => screen.getByRole("img", { name: /Donut chart|Where/ });

const slices = [
  { id: "flood", label: "Flood", value: 60 },
  { id: "heat", label: "Heat", value: 40 },
];

test("the ring is one image that names its slices, and the legend stays outside it", () => {
  render(<DonutChart slices={slices} title="Acme" titleValue="6%" />);
  expect(ring().getAttribute("aria-label")).toBe("Donut chart. 2 slices: Flood 60%, Heat 40%. Acme 6%.");
  expect(ring().contains(screen.getByRole("button", { name: /Flood/ }))).toBe(false);
});

test("ariaLabel replaces the summary", () => {
  render(<DonutChart slices={slices} ariaLabel="Where the loss comes from" />);
  expect(ring().getAttribute("aria-label")).toBe("Where the loss comes from");
});

test("a slice with no value is left out of the summary", () => {
  render(<DonutChart slices={[...slices, { id: "x", label: "Missing", value: null }, { id: "y", label: "Bad", value: Number.NaN }]} />);
  expect(ring().getAttribute("aria-label")).toBe("Donut chart. 2 slices: Flood 60%, Heat 40%.");
});

test("with no value left the ring says there is no data", () => {
  render(<DonutChart slices={[{ id: "x", label: "Missing", value: undefined }]} noDataLabel="Nothing yet" />);
  expect(ring().getAttribute("aria-label")).toBe("Donut chart. No data.");
  expect(screen.getByText("Nothing yet")).toBeTruthy();
});

test("when the ring shows 'No data' because every value is zero or negative, the summary names no slice and no score", () => {
  render(<DonutChart slices={[{ id: "a", label: "Flood", value: 0 }, { id: "b", label: "Heat", value: -5 }]} title="Acme" titleValue="6%" />);
  expect(screen.getByText("No data")).toBeTruthy();
  expect(ring().getAttribute("aria-label")).toBe("Donut chart. No data. Acme.");
});

test("the summary names the slices the ring draws: a small one is read as part of Others", () => {
  render(<DonutChart slices={[{ id: "a", label: "Big", value: 99 }, { id: "b", label: "Tiny", value: 0.5 }]} othersLabel="Others" />);
  expect(ring().getAttribute("aria-label")).toContain("Others");
  expect(ring().getAttribute("aria-label")).not.toContain("Tiny");
});

test("clicking a legend entry reports its slice, with a number value", () => {
  const onSliceClick = vi.fn();
  render(<DonutChart slices={slices} onSliceClick={onSliceClick} />);
  fireEvent.click(screen.getByRole("button", { name: /Heat/ }));
  expect(onSliceClick).toHaveBeenCalledTimes(1);
  expect(onSliceClick).toHaveBeenCalledWith(expect.objectContaining({ id: "heat", value: 40 }));
});

test("a small slice is merged into Others, which cannot be clicked", () => {
  const onSliceClick = vi.fn();
  render(
    <DonutChart
      slices={[{ id: "a", label: "Big", value: 99 }, { id: "b", label: "Tiny", value: 0.5 }]}
      onSliceClick={onSliceClick}
    />,
  );
  expect(screen.queryByRole("button", { name: /Tiny/ })).toBeNull();
  fireEvent.click(screen.getByRole("button", { name: /Others/ }));
  expect(onSliceClick).not.toHaveBeenCalled();
});
