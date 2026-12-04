import { type ReactNode, useId, useState } from "react";
import { Tooltip } from "react-tooltip";
import { TOOLTIP_Z_INDEX } from "../../../shared";
import type { GaugeProps } from "./config";
import { NEEDLE_ID } from "./constants";
import { ReactSpeedometer } from "./react-speedometer";
import { isValidNumber } from "./util";

export type GaugeComponentProps = Omit<GaugeProps, "tooltipIdPrefix" | "setTooltipPosition"> & {
  /** Content of the hover tooltip on the first needle. Nothing is shown when empty. */
  needleTooltipContent?: ReactNode;
  needle2TooltipContent?: ReactNode;
};

const clampPercent = (value: number | undefined) =>
  isValidNumber(value) ? Math.min(value, 100) : Number.NaN;

/** The gauge plus a tooltip that follows the cursor over each needle. */
export function Gauge({ needleTooltipContent, needle2TooltipContent, value, value2, ...props }: GaugeComponentProps) {
  const prefix = `speedometer-${useId().replace(/:/g, "")}`;
  const [position, setPosition] = useState({ x: -1000, y: -1000 });
  // The needle parks the position at -1000 when the cursor leaves it.
  const visible = position.x >= 0 && position.y >= 0;
  const tooltip = (id: string, content: ReactNode) =>
    content ? (
      <Tooltip
        id={`${prefix}-${id}`}
        style={{ opacity: visible ? 1 : 0, zIndex: TOOLTIP_Z_INDEX }}
        position={position}
        positionStrategy="fixed"
      >
        {content}
      </Tooltip>
    ) : null;

  return (
    <>
      <ReactSpeedometer
        {...props}
        value={clampPercent(value)}
        value2={clampPercent(value2)}
        tooltipIdPrefix={prefix}
        setTooltipPosition={setPosition}
      />
      {tooltip(NEEDLE_ID.needle1, needleTooltipContent)}
      {tooltip(NEEDLE_ID.needle2, needle2TooltipContent)}
    </>
  );
}
