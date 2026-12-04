import { scaleLinear } from "d3-scale";

export const isValidNumber = (value: unknown): value is number =>
  typeof value === "number" && !Number.isNaN(value);

/** Sum of the first `index` items. */
export function sumArrayTill(array: readonly number[], index: number): number {
  let sum = 0;
  for (let i = 0; i < Math.min(index, array.length); i++) sum += array[i];
  return sum;
}

/**
 * Segment sizes as fractions of the dial. Without custom stops, `defaultTickData`
 * is returned as is. Stops must start at `min` and end at `max`.
 */
export function calculateSegmentStops({
  tickData,
  customSegmentStops,
  min,
  max,
}: {
  tickData: number[];
  customSegmentStops: readonly number[];
  min: number;
  max: number;
}): number[] {
  if (!Array.isArray(customSegmentStops) || customSegmentStops.length === 0) return tickData;
  if (customSegmentStops[0] !== min) {
    throw new Error(`First value should be equivalent to min value given. Current min value - ${min}`);
  }
  if (customSegmentStops[customSegmentStops.length - 1] !== max) {
    throw new Error(`Last value should be equivalent to max value given. Current max value - ${max}`);
  }
  return customSegmentStops.slice(1).map((stop, i) => (stop - customSegmentStops[i]) / (max - min));
}

export function calculateNeedleHeight({ heightRatio, radius }: { heightRatio: number; radius: number }): number {
  if (heightRatio < 0 || heightRatio > 1) {
    throw new Error(`Invalid needleHeightRatio given - ${heightRatio}`);
  }
  return Math.round(radius * heightRatio);
}

/** How many segment labels to show: `maxSegmentLabelCount` when it is within 0..segmentCount, else all. */
export function calculateSegmentLabelCount({
  maxSegmentLabelCount,
  segmentCount,
}: {
  maxSegmentLabelCount: number;
  segmentCount: number;
}): number {
  const max = Number.parseInt(String(maxSegmentLabelCount), 10);
  const segments = Number.parseInt(String(segmentCount), 10);
  return Number.isFinite(max) && max >= 0 && max <= segments ? max : segments;
}

export const calculateScale = ({ min, max }: { min: number; max: number }) =>
  scaleLinear().range([0, 1]).domain([min, max]);

export function calculateTicks(
  scale: ReturnType<typeof calculateScale>,
  { min, max, segments }: { min: number; max: number; segments: number },
): number[] {
  let ticks = scale.ticks(segments);
  // d3 ticks can overshoot or undershoot the count (https://github.com/d3/d3-scale/issues/149): split it ourselves.
  if ((ticks[ticks.length - 1] !== max || segments < ticks.length) && ticks.length > 1) {
    const diff = (max - min) / segments;
    ticks = [min];
    for (let i = 0; i < segments; i++) ticks.push(min + (i + 1) * diff);
  }
  if (ticks.length === 1) ticks = [min, max];
  return ticks;
}

export const deg2rad = (deg: number) => (deg * Math.PI) / 180;

export const centerTranslation = (r: number, paddingHorizontal: number, paddingVertical: number) =>
  `translate(${r + paddingHorizontal}, ${r + paddingVertical}) scale(0.98)`;
