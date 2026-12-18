/** Risk ramp, low (green) to high (red): the speedometer's default segment colours and the map's default for risk values. */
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

/** Impact ramp, pale to dark red: for impact scores and values. */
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

/**
 * Seven-colour ramps, light to dark, for hazards: the map's colour for a hazard, so a chart can match it.
 * `default` is the blue ramp of a hazard with none of its own.
 */
export const HAZARD_COLOURS = {
  default: [
    "#C4DFEE",
    "#6DAED5",
    "#4A98C9",
    "#2F7FBC",
    "#1764AB",
    "#094A91",
    "#08306B",
  ],
  wind: [
    "#D6CCE0",
    "#BD9DDD",
    "#A47BCC",
    "#905DC0",
    "#7B40B5",
    "#62328F",
    "#48256A",
  ],
  frostFreezeThaw: [
    "#CDEEF4",
    "#94E0F0",
    "#5ED1E8",
    "#29C2E0",
    "#189AB4",
    "#087186",
    "#04414E",
  ],
  cyclone: [
    "#E4DFDD",
    "#C3B4AC",
    "#A99489",
    "#8E7467",
    "#766156",
    "#5F4D45",
    "#4C382F",
  ],
  heatFire: [
    "#F2E5D9",
    "#F6BD98",
    "#EF834D",
    "#EC5C27",
    "#CE3812",
    "#A72511",
    "#81160E",
  ],
} as const satisfies Record<string, readonly string[]>;

export type HazardColourName = keyof typeof HAZARD_COLOURS;
