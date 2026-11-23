/**
 * Tooltip theme values shared by the map and chart tooltips. They mirror the
 * map tooltip's Tailwind classes (src/maps/shared/map-tooltip.tsx), so change
 * them here and in that component together.
 */
export type TooltipUiStyle = "light" | "dark";

export type TooltipThemeTokens = {
  shell: string;
  border: string;
  shadow: string;
  title: string;
  muted: string;
  value: string;
  rule: string;
};

export const TOOLTIP_THEME: Record<TooltipUiStyle, TooltipThemeTokens> = {
  dark: {
    shell: "rgba(0,0,0,0.92)",
    border: "rgba(255,255,255,0.12)",
    shadow: "0 18px 50px rgba(0,0,0,0.45)",
    title: "#e5e7eb",
    muted: "#9e9fa2",
    value: "#e5e7eb",
    rule: "rgba(255,255,255,0.1)",
  },
  light: {
    shell: "rgba(255,255,255,0.94)",
    border: "rgba(0,0,0,0.08)",
    shadow: "0 18px 50px rgba(24,0,17,0.22)",
    title: "#333",
    muted: "#595a5a",
    value: "#333",
    rule: "rgba(0,0,0,0.08)",
  },
};

export const TOOLTIP_Z_INDEX = 360;
