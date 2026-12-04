/** Tooltip anchor ids. Prefixed per chart instance so two gauges on a page do not share a tooltip. */
export const NEEDLE_ID = { needle1: "needle-1", needle2: "needle-2" } as const;

export const NEEDLE_FOCUS = { needle: "needle", needle2: "needle2" } as const;
export type NeedleFocus = (typeof NEEDLE_FOCUS)[keyof typeof NEEDLE_FOCUS] | null;

/** Risk ramp, low (green) to high (red). The gauge's default segment colours. */
export const CLIMATE_RISK_COLOURS = [
  "#5b8f1f",
  "#67a432",
  "#8bc34c",
  "#b2dd80",
  "#fde064",
  "#f8c654",
  "#e99643",
  "#cc5b38",
  "#b93e32",
  "#ad2927",
] as const;

/** Impact ramp, pale to dark red. */
export const IMPACT_CLIMATE_RISK_COLOURS = [
  "#fed6c3",
  "#feba9a",
  "#fa9b75",
  "#fc845f",
  "#fb5b37",
  "#ef3b2c",
  "#e41d24",
  "#cb181d",
  "#a50f15",
  "#67000d",
] as const;
