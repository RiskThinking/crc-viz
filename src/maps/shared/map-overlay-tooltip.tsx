import type { ReactElement } from "react";
import { Tooltip } from "react-tooltip";
import type { BaseMapUiStyle } from "./base-map";
import { MAP_OVERLAY_TOOLTIP_ID, mapOverlayTooltipProps } from "./overlay";

/** Single shared tooltip root for map overlay anchors. */
export function MapOverlayTooltip({
  uiStyle,
}: {
  uiStyle: BaseMapUiStyle;
}): ReactElement {
  return (
    <Tooltip
      id={MAP_OVERLAY_TOOLTIP_ID}
      place="top"
      delayShow={150}
      {...mapOverlayTooltipProps(uiStyle)}
    />
  );
}
