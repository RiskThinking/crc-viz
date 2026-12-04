import { describe, expect, it, vi } from "vitest";
import { getConfig, configureTickData, configureTicks } from "./config";
import { getNeedleTransition } from "./transitions";
import {
  calculateNeedleHeight,
  calculateScale,
  calculateSegmentLabelCount,
  calculateSegmentStops,
  calculateTicks,
  sumArrayTill,
} from "./util";
import { formatValueText } from "../speedometer-chart";

describe("gauge maths", () => {
  it("sums the first n items", () => {
    expect(sumArrayTill([1, 2, 3], 2)).toBe(3);
    expect(sumArrayTill([1, 2, 3], 10)).toBe(6);
  });

  it("puts ten ticks, 0 to 100, on a ten segment gauge", () => {
    const scale = calculateScale({ min: 0, max: 100 });
    expect(calculateTicks(scale, { min: 0, max: 100, segments: 10 })).toEqual([0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100]);
  });

  it("splits the range itself when d3 ticks do not land on the max", () => {
    const scale = calculateScale({ min: 0, max: 7 });
    expect(calculateTicks(scale, { min: 0, max: 7, segments: 3 })).toEqual([0, 7 / 3, 14 / 3, 7]);
  });

  it("limits the label count to the segment count", () => {
    expect(calculateSegmentLabelCount({ maxSegmentLabelCount: -1, segmentCount: 10 })).toBe(10);
    expect(calculateSegmentLabelCount({ maxSegmentLabelCount: 4, segmentCount: 10 })).toBe(4);
    expect(calculateSegmentLabelCount({ maxSegmentLabelCount: 20, segmentCount: 10 })).toBe(10);
  });

  it("turns custom stops into segment fractions, and rejects stops that miss the range", () => {
    expect(calculateSegmentStops({ tickData: [], customSegmentStops: [0, 25, 100], min: 0, max: 100 })).toEqual([0.25, 0.75]);
    expect(() => calculateSegmentStops({ tickData: [], customSegmentStops: [5, 100], min: 0, max: 100 })).toThrow();
    expect(() => calculateSegmentStops({ tickData: [], customSegmentStops: [0, 90], min: 0, max: 100 })).toThrow();
  });

  it("sizes the needle from the radius and rejects ratios outside 0..1", () => {
    expect(calculateNeedleHeight({ heightRatio: 0.9, radius: 100 })).toBe(90);
    expect(() => calculateNeedleHeight({ heightRatio: 1.5, radius: 100 })).toThrow();
  });
});

describe("gauge config", () => {
  const config = getConfig({
    props: { value: 10, width: 400, height: 220, minValue: 0, maxValue: 100, segments: 10, segmentColors: ["#a", "#b"] },
    parentWidth: 0,
    parentHeight: 0,
  });

  it("uses the given size, and a ring a quarter of the width", () => {
    expect(config.width).toBe(400);
    expect(config.ringWidth).toBe(100);
  });

  it("takes the size from the parent when fluid", () => {
    const fluid = getConfig({ props: { value: 1, fluidWidth: true, width: 50 }, parentWidth: 320, parentHeight: 170 });
    expect([fluid.width, fluid.height]).toEqual([320, 170]);
  });

  it("falls back to the default for props passed as undefined", () => {
    const c = getConfig({ props: { value: 1, needleHeightRatio: undefined, width: 300 }, parentWidth: 0, parentHeight: 0 });
    expect(c.needleHeightRatio).toBe(0.9);
  });

  it("makes ten equal segments and eleven ticks", () => {
    expect(configureTickData(config)).toHaveLength(10);
    expect(configureTicks(config)).toHaveLength(11);
  });
});

describe("needle transition", () => {
  it("looks up a d3 easing by name", () => {
    expect(getNeedleTransition("easeLinear")(0.5)).toBe(0.5);
  });

  it("warns and falls back for an unknown name", () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    expect(getNeedleTransition("nope")(0.5)).toBe(0.5);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});

describe("formatValueText", () => {
  it("shows a score as a percentage", () => {
    expect(formatValueText(42)).toBe("42%");
    expect(formatValueText("7")).toBe("7%");
  });

  it("shows under one as '< 1%'", () => {
    expect(formatValueText(0)).toBe("< 1%");
    expect(formatValueText(0.4)).toBe("< 1%");
  });

  it("passes text through and reads a missing value as No Data", () => {
    expect(formatValueText("No Assets")).toBe("No Assets");
    expect(formatValueText(null)).toBe("No Data");
    expect(formatValueText(undefined)).toBe("No Data");
  });
});
