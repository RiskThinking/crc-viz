export type BaseMapStyle = "default" | "light" | "dark" | "satellite";

/** Map overlay UI theme — aligned with `LegendStyle` in `legend.tsx`. */
export type BaseMapUiStyle = "light" | "dark";

export type BaseMapOption = {
  value: BaseMapStyle;
  label: string;
  /** Thumbnail URL shown in the layer control. */
  preview: string;
};

export const getBaseMapUiStyle = (mapStyle: BaseMapStyle): BaseMapUiStyle =>
  mapStyle === "dark" || mapStyle === "satellite" ? "dark" : "light";

/** Hover tooltip style — inverted from overlay chrome for contrast with the basemap. */
export const getBaseMapTooltipStyle = (
  mapStyle: BaseMapStyle,
): BaseMapUiStyle =>
  getBaseMapUiStyle(mapStyle) === "dark" ? "light" : "dark";
