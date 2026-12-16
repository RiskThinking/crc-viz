import type { CSSProperties } from "react";
import type { BaseMapUiStyle } from "./base-map";

/** Shared map overlay panel chrome — legend, layer control, base map selector. */
const MAP_OVERLAY_PANEL_BG_CLASS: Record<BaseMapUiStyle, string> = {
  light: "bg-white/90",
  dark: "bg-panel-dark/90",
};

/** Corner of the map a panel is anchored to. */
export type MapOverlayPlacement =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  /** Not against a map edge (e.g. inset buttons, popovers): shadow all round. */
  | "floating";

/**
 * Shadows cast only toward the map interior (negative spread, offset away from
 * the anchoring edges) so they are never clipped by the map edge.
 */
const MAP_OVERLAY_SHADOW_CLASS: Record<
  BaseMapUiStyle,
  Record<MapOverlayPlacement, string>
> = {
  dark: {
    "top-left": "shadow-[3px_3px_8px_-2px_rgba(10,15,25,0.5)]",
    "top-right": "shadow-[-3px_3px_8px_-2px_rgba(10,15,25,0.5)]",
    "bottom-left": "shadow-[3px_-3px_8px_-2px_rgba(10,15,25,0.5)]",
    "bottom-right": "shadow-[-3px_-3px_8px_-2px_rgba(10,15,25,0.5)]",
    floating: "shadow-[0_4px_18px_rgba(10,15,25,0.75)]",
  },
  light: {
    "top-left": "shadow-[1px_1px_4px_-1px_rgba(24,0,17,0.14)]",
    "top-right": "shadow-[-1px_1px_4px_-1px_rgba(24,0,17,0.14)]",
    "bottom-left": "shadow-[1px_-1px_4px_-1px_rgba(24,0,17,0.14)]",
    "bottom-right": "shadow-[-1px_-1px_4px_-1px_rgba(24,0,17,0.14)]",
    floating: "shadow-[0_2px_8px_rgba(24,0,17,0.18)]",
  },
};

const MAP_OVERLAY_PANEL_BACKDROP_CLASS = "backdrop-blur-[2px]";

/**
 * Light-mode only. Outer drop-shadows clip under map `overflow: hidden` at the
 * chart edges; inset keeps position and stays fully visible.
 */
export const MAP_OVERLAY_ELEVATION_CLASS =
  "shadow-[inset_0_0_0_1px_rgba(0,0,0,0.12),inset_0_1px_2px_rgba(0,0,0,0.06)]";

export function mapOverlayPanelClass(
  uiStyle: BaseMapUiStyle,
  options?: { elevated?: boolean; placement?: MapOverlayPlacement },
): string {
  // A placement gives the directional shadow; otherwise fall back to the
  // light-mode inset ring for panels that ask to be `elevated`.
  const elevation = options?.placement
    ? ` ${MAP_OVERLAY_SHADOW_CLASS[uiStyle][options.placement]}`
    : options?.elevated && uiStyle === "light"
      ? ` ${MAP_OVERLAY_ELEVATION_CLASS}`
      : "";
  return `${MAP_OVERLAY_PANEL_BG_CLASS[uiStyle]} ${MAP_OVERLAY_PANEL_BACKDROP_CLASS}${elevation}`;
}

/** Match map hover tooltip: inverted from basemap chrome for contrast. */
const MAP_OVERLAY_TOOLTIP_THEME: Record<
  BaseMapUiStyle,
  { className: string; style: CSSProperties }
> = {
  dark: {
    className: "bg-white text-black",
    style: { backgroundColor: "white", color: "black" },
  },
  light: {
    className: "bg-black text-white",
    style: { backgroundColor: "black", color: "white" },
  },
};

/**
 * Shared react-tooltip container id for map overlays (legend, compare chips,
 * timeline). Mount one MapOverlayTooltip and point triggers at it with
 * data-tooltip-id + data-tooltip-content.
 */
export const MAP_OVERLAY_TOOLTIP_ID = "map-overlay-tooltip";

/** Shared `react-tooltip` chrome for map overlays (legend unit, compare chips). */
export function mapOverlayTooltipProps(
  uiStyle: BaseMapUiStyle,
  options?: { maxWidthClass?: string },
): { className: string; style: CSSProperties; opacity: number } {
  const theme = MAP_OVERLAY_TOOLTIP_THEME[uiStyle];
  const maxWidthClass = options?.maxWidthClass ?? "max-w-[340px]";
  return {
    className: `z-tooltip ${maxWidthClass} rounded-[6px] text-xs backdrop-blur-[2px] ${theme.className}`,
    style: theme.style,
    opacity: 0.9,
  };
}

/** An overlay panel with its border and text colour for the theme: the card the controls sit in. */
export const mapPanelClass = (uiStyle: BaseMapUiStyle, placement?: MapOverlayPlacement) =>
  `${mapOverlayPanelClass(uiStyle, { placement })} ${
    uiStyle === "dark" ? "border-white text-white" : "border-black text-black"
  }`;

/** A base map tile in the selector: highlighted when selected, themed hover. */
export const baseMapTileClass = (isSelected: boolean, uiStyle: BaseMapUiStyle) =>
  uiStyle === "dark"
    ? isSelected
      ? "bg-indicators-active-3 text-white ring-2 ring-indicators-active-dark hover:bg-indicator-active-4 hover:text-white"
      : "text-white hover:bg-indicator-active-4 hover:text-white"
    : isSelected
      ? "bg-highlight text-black hover:bg-indicators-active-3 hover:text-white"
      : "text-black hover:bg-indicators-active-3 hover:text-white";
