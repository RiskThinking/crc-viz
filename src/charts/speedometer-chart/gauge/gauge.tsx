import type { GaugeProps } from "./config";
import { ReactSpeedometer } from "./react-speedometer";
import { isValidNumber } from "./util";

const clampPercent = (value: number | undefined) =>
  isValidNumber(value) ? Math.min(value, 100) : Number.NaN;

/** The gauge, with its values held to 100. The tooltip is the chart's job: see `onNeedleHover`. */
export function Gauge({ value, value2, ...props }: GaugeProps) {
  return <ReactSpeedometer {...props} value={clampPercent(value)} value2={clampPercent(value2)} />;
}
