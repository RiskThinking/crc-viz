import {
  interpolateCividis,
  interpolateCool,
  interpolateInferno,
  interpolateMagma,
  interpolatePlasma,
  interpolateTurbo,
  interpolateViridis,
  interpolateWarm,
  schemeBlues,
  schemeBuGn,
  schemeBuPu,
  schemeGnBu,
  schemeGreens,
  schemeGreys,
  schemeOranges,
  schemeOrRd,
  schemePuBu,
  schemePuBuGn,
  schemePuRd,
  schemePurples,
  schemeRdPu,
  schemeReds,
  schemeYlGn,
  schemeYlGnBu,
  schemeYlOrBr,
  schemeYlOrRd,
} from "d3-scale-chromatic";

/** Discrete ramp size. */
const RAMP_SIZE = 7;

/** Custom sequential palettes (independent of d3 named schemes). */
const CUSTOM_PALETTES = {
  softBlue: [
    "#C4DFEE",
    "#6DAED5",
    "#4A98C9",
    "#2F7FBC",
    "#1764AB",
    "#094A91",
    "#08306B",
  ],
  violet: [
    "#D6CCE0",
    "#BD9DDD",
    "#A47BCC",
    "#905DC0",
    "#7B40B5",
    "#62328F",
    "#48256A",
  ],
  teal: [
    "#CDEEF4",
    "#94E0F0",
    "#5ED1E8",
    "#29C2E0",
    "#189AB4",
    "#087186",
    "#04414E",
  ],
  taupe: [
    "#E4DFDD",
    "#C3B4AC",
    "#A99489",
    "#8E7467",
    "#766156",
    "#5F4D45",
    "#4C382F",
  ],
  coral: [
    "#F2E5D9",
    "#F6BD98",
    "#EF834D",
    "#EC5C27",
    "#CE3812",
    "#A72511",
    "#81160E",
  ],
} as const;

/** Sequential colour ramps offered by the settings panel's "By key" fill. */
export type ColourScheme = {
  id: string;
  label: string;
  colors: readonly string[];
};

function fromInterpolator(interpolate: (t: number) => string): string[] {
  const colors: string[] = [];
  for (let i = 0; i < RAMP_SIZE; i++) {
    colors.push(interpolate(i / (RAMP_SIZE - 1)));
  }
  return colors;
}

function fromScheme(scheme: readonly (readonly string[])[]): string[] {
  const ramp = scheme[RAMP_SIZE] ?? scheme[scheme.length - 1];
  return [...(ramp ?? [])];
}

/**
 * Sequential ramps: custom palettes first, then
 * [d3-scale-chromatic](https://d3js.org/d3-scale-chromatic/sequential).
 */
export const COLOUR_SCHEMES: readonly ColourScheme[] = [
  { id: "softBlue", label: "Soft Blue", colors: CUSTOM_PALETTES.softBlue },
  { id: "violet", label: "Violet", colors: CUSTOM_PALETTES.violet },
  { id: "teal", label: "Teal", colors: CUSTOM_PALETTES.teal },
  { id: "taupe", label: "Taupe", colors: CUSTOM_PALETTES.taupe },
  { id: "coral", label: "Coral", colors: CUSTOM_PALETTES.coral },
  { id: "blues", label: "D3 Blues", colors: fromScheme(schemeBlues) },
  { id: "greens", label: "Greens", colors: fromScheme(schemeGreens) },
  { id: "greys", label: "Greys", colors: fromScheme(schemeGreys) },
  { id: "oranges", label: "Oranges", colors: fromScheme(schemeOranges) },
  { id: "purples", label: "Purples", colors: fromScheme(schemePurples) },
  { id: "reds", label: "Reds", colors: fromScheme(schemeReds) },
  { id: "buGn", label: "BuGn", colors: fromScheme(schemeBuGn) },
  { id: "buPu", label: "BuPu", colors: fromScheme(schemeBuPu) },
  { id: "gnBu", label: "GnBu", colors: fromScheme(schemeGnBu) },
  { id: "orRd", label: "OrRd", colors: fromScheme(schemeOrRd) },
  { id: "puBu", label: "PuBu", colors: fromScheme(schemePuBu) },
  { id: "puBuGn", label: "PuBuGn", colors: fromScheme(schemePuBuGn) },
  { id: "puRd", label: "PuRd", colors: fromScheme(schemePuRd) },
  { id: "rdPu", label: "RdPu", colors: fromScheme(schemeRdPu) },
  { id: "ylGn", label: "YlGn", colors: fromScheme(schemeYlGn) },
  { id: "ylGnBu", label: "YlGnBu", colors: fromScheme(schemeYlGnBu) },
  { id: "ylOrBr", label: "YlOrBr", colors: fromScheme(schemeYlOrBr) },
  { id: "ylOrRd", label: "YlOrRd", colors: fromScheme(schemeYlOrRd) },
  {
    id: "viridis",
    label: "Viridis",
    colors: fromInterpolator(interpolateViridis),
  },
  {
    id: "inferno",
    label: "Inferno",
    colors: fromInterpolator(interpolateInferno),
  },
  { id: "magma", label: "Magma", colors: fromInterpolator(interpolateMagma) },
  {
    id: "plasma",
    label: "Plasma",
    colors: fromInterpolator(interpolatePlasma),
  },
  {
    id: "cividis",
    label: "Cividis",
    colors: fromInterpolator(interpolateCividis),
  },
  { id: "turbo", label: "Turbo", colors: fromInterpolator(interpolateTurbo) },
  { id: "cool", label: "Cool", colors: fromInterpolator(interpolateCool) },
  { id: "warm", label: "Warm", colors: fromInterpolator(interpolateWarm) },
] as const;
