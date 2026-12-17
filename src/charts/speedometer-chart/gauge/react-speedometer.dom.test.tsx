// @vitest-environment jsdom
import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { stubLayout } from "../../../test/dom";
import { ReactSpeedometer } from "./react-speedometer";

beforeEach(() => stubLayout());
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

// renderGauge(snap): true keeps the needles where they are, false sweeps them up from zero.
const spyOnRedraws = () => vi.spyOn(ReactSpeedometer.prototype as unknown as { renderGauge: (snap?: boolean) => void }, "renderGauge");

test("a resize soon after a hover snaps the needles instead of sweeping them from zero", () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const { rerender } = render(<ReactSpeedometer fluidWidth value={50} needleTransitionDuration={500} />);
  const redraws = spyOnRedraws();

  now = 2000; // the first sweep is long over
  rerender(<ReactSpeedometer fluidWidth value={50} needleTransitionDuration={500} needleFocus="needle" />); // a hover
  now = 2100; // a resize 100 ms later, inside what would be a sweep
  rerender(<ReactSpeedometer fluidWidth value={50} needleTransitionDuration={500} needleFocus="needle" forceRender />);

  expect(redraws).toHaveBeenCalledTimes(1);
  expect(redraws).toHaveBeenLastCalledWith(true);
});

test("a resize right after a new score does not cut the sweep short", () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const { rerender } = render(<ReactSpeedometer fluidWidth value={50} needleTransitionDuration={500} />);
  const redraws = spyOnRedraws();

  now = 2000;
  rerender(<ReactSpeedometer fluidWidth value={70} needleTransitionDuration={500} />);
  now = 2100;
  rerender(<ReactSpeedometer fluidWidth value={70} needleTransitionDuration={500} forceRender />);

  expect(redraws).toHaveBeenLastCalledWith(false);
});

test("a missing score (NaN, as the chart passes it) counts as unchanged, so repeated resizes keep snapping", () => {
  let now = 0;
  vi.spyOn(performance, "now").mockImplementation(() => now);
  const props = { fluidWidth: true, value: 50, value2: Number.NaN, needleTransitionDuration: 500 };
  const { rerender } = render(<ReactSpeedometer {...props} />);
  const redraws = spyOnRedraws();

  now = 2000;
  rerender(<ReactSpeedometer {...props} needleFocus="needle" />); // a hover: nothing changed in the scores
  now = 2100;
  rerender(<ReactSpeedometer {...props} needleFocus="needle" width={300} />); // a resize
  now = 2150;
  rerender(<ReactSpeedometer {...props} needleFocus="needle" width={310} />); // and another, as a window drag does

  expect(redraws).toHaveBeenCalledTimes(2);
  expect(redraws).toHaveBeenNthCalledWith(1, true);
  expect(redraws).toHaveBeenNthCalledWith(2, true);
});
