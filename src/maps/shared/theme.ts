/** Subset of the app theme that the shared map components read. */
export const THEME_COLORS = {
  white: "#fff",
  black: "#000",
  "neutrals-dark-gray": "#595A5A",
  "neutrals-mid-gray": "#9E9FA2",
  "neutrals-light-gray": "#E5E7EB",
  "neutrals-gen-borders": "#D2D5DA",
} as const;

export const Z_INDEX = {
  mapOverlay: 100,
  mapOverlayMenu: 110,
  tooltip: 360,
} as const;
