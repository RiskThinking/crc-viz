import type { IconType } from "react-icons";
import {
  MdAcUnit,
  MdAir,
  MdCyclone,
  MdDeviceThermostat,
  MdGrass,
  MdLocalFireDepartment,
  MdNightsStay,
  MdSevereCold,
  MdTerrain,
  MdThermostat,
  MdWhatshot,
  MdWaterDrop,
  MdWaves,
  MdWbSunny,
  MdWater,
} from "react-icons/md";
import type { FieldInfo, LegendScaleKind, MapLayerStyle } from "./types";

const RISK_COLOURS = [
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

const IMPACT_RISK_COLOURS = [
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

export const CLIMATE_RISK_COLOURS: readonly string[] = Object.freeze([
  ...RISK_COLOURS,
]);

export const IMPACT_CLIMATE_RISK_COLOURS: readonly string[] = Object.freeze([
  ...IMPACT_RISK_COLOURS,
]);

/**
 * Defaults for RTAI-generated archives, so a layer renders sensibly without
 * styling props. Edit this file to teach the map about a new kind of field.
 */

/** Risk-factor ramps, copied from Visual Eyes (`HAZARD_COLOURS`). */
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
  frostFreezeThow: [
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

/**
 * Candidate fills for point layers: saturated mid-tones that read on a light
 * basemap. `contrastPointColours` picks the one whose hue is furthest from the
 * ramps used by the polygon and hex layers.
 */
export const POINT_COLOURS: readonly string[] = [
  "#2563eb", // blue
  "#7c3aed", // violet
  "#c026d3", // magenta
  "#ea580c", // orange
  "#0d9488", // teal
  "#16a34a", // green
];

/**
 * Hazard families: the icon and colour ramp shared by related hazards, so a
 * hazard states its family once instead of repeating them.
 */
export const FAMILIES = {
  cold: { icon: MdAcUnit, colour: HAZARD_COLOURS.frostFreezeThow },
  cold_spell: { icon: MdSevereCold, colour: HAZARD_COLOURS.frostFreezeThow },
  freezethaw: {
    icon: MdDeviceThermostat,
    colour: HAZARD_COLOURS.frostFreezeThow,
  },
  cyclone: { icon: MdCyclone, colour: HAZARD_COLOURS.cyclone },
  fire: { icon: MdLocalFireDepartment, colour: HAZARD_COLOURS.heatFire },
  heat_wave: { icon: MdWhatshot, colour: HAZARD_COLOURS.heatFire },
  tropical: { icon: MdNightsStay, colour: HAZARD_COLOURS.heatFire },
  growing: { icon: MdGrass, colour: HAZARD_COLOURS.heatFire },
  temperature: { icon: MdThermostat, colour: HAZARD_COLOURS.heatFire },
  heat: { icon: MdWbSunny, colour: HAZARD_COLOURS.heatFire },
  wind: { icon: MdAir, colour: HAZARD_COLOURS.wind },
  sea: { icon: MdWaves, colour: HAZARD_COLOURS.default },
  dry: { icon: MdTerrain, colour: HAZARD_COLOURS.default },
  water: { icon: MdWaterDrop, colour: HAZARD_COLOURS.default },
  flood: { icon: MdWater, colour: HAZARD_COLOURS.default },
} as const satisfies Record<
  string,
  { icon: IconType; colour: readonly string[] }
>;

export type HazardFamily = keyof typeof FAMILIES;

/**
 * Broad name patterns for fields that are not in `HAZARD_UNIT_SEMANTICS`
 * (e.g. "temperature (C)", "frost_risk"). Ordered: the first match wins.
 * `unit` is assumed for the value key terms we can settle on without the table:
 * precipitation in mm, temperature in ℃.
 */
const GENERIC_FAMILY_RULES: {
  match: RegExp;
  family: HazardFamily;
  unit?: string;
}[] = [
  { match: /thaw|thw/i, family: "freezethaw" },
  { match: /cold_spell|windchill/i, family: "cold_spell" },
  { match: /frost|frz|freeze/i, family: "cold" },
  { match: /cyclone|hurricane|typhoon/i, family: "cyclone" },
  { match: /fire|fwi|wildfire/i, family: "fire" },
  { match: /heat_wave|hot_spell/i, family: "heat_wave" },
  { match: /hot[_ ]?days|heat/i, family: "heat" },
  { match: /temp(erature)?([^a-z]|$)/i, family: "heat", unit: "℃" },
  { match: /wind/i, family: "wind" },
  { match: /sea[_ ]?level|slr/i, family: "sea" },
  { match: /rain|precip|prcp|rx\d+day/i, family: "water", unit: "mm" },
  { match: /flood|inundat/i, family: "flood" },
];

export type HazardInfo = {
  family: HazardFamily;
  /** Overrides the family icon for this hazard. */
  icon?: IconType;
  /** Display name, from Visual Eyes `RISK_OPTIONS` (app/constants/filters.ts). */
  label?: string;
  unit: string;
  /** Only where a source states it. */
  semantics?: string;
  /** Loose fallback, tested against value_semantics then the field/layer key. */
  match?: RegExp;
};

/**
 * Hazard id -> { unit, semantics, match? }. Mostly copied verbatim from
 * hazard-curve-explorer `HAZARD_UNIT_SEMANTICS`; the flood, sea level and
 * cyclone entries come from city-risks / the website; their semantics are
 * short phrases condensed from that repo's legend prose, not verbatim. `match` is a last-resort pattern for names that are not the id (e.g.
 * `tx_max_rp25`, `Heat Wave Index`); the longest matching id wins. Dimensionless hazards have unit "" (source: "dimensionless").
 */
export const HAZARD_UNIT_SEMANTICS: Record<string, HazardInfo> = {
  at: {
    family: "temperature",
    label: "Daily Apparent Temperature",
    unit: "K",
    semantics: "daily apparent temperature",
    match: /(^|[^a-z])at([^a-z]|$)/i,
  },
  bui: {
    family: "fire",
    label: "Maximum Build Up Index",
    unit: "",
    semantics: "annual maximum Build Up Index",
    match: /(^|[^a-z])bui([^a-z]|$)/i,
  },
  calm_days: {
    family: "wind",
    label: "Calm Days",
    unit: "(m/s) days",
    semantics: "annual sum of positive wind-speed excess above threshold",
    match: /(^|[^a-z])calm[_ -]?days([^a-z]|$)/i,
  },
  cflood: {
    family: "flood",
    label: "Coastal Flood",
    unit: "m",
    semantics: "projected inundation depth from coastal flooding",
    match: /coastal|cflood/i,
  },
  cold_spell_days: {
    family: "cold_spell",
    label: "Cold-Spell Days",
    unit: "days",
    semantics: "annual total days in cold-spell events",
    match: /(^|[^a-z])cold[_ -]?spell[_ -]?days([^a-z]|$)/i,
  },
  cold_spell_frequency: {
    family: "cold_spell",
    label: "Cold-Spell Events",
    unit: "events",
    semantics: "annual count of cold-spell events",
    match: /(^|[^a-z])cold[_ -]?spell[_ -]?frequency([^a-z]|$)/i,
  },
  cooling_degree_days: {
    family: "heat",
    label: "Cooling Degree-Day Accumulation",
    unit: "K days",
    semantics: "annual cooling degree-day accumulation",
    match: /(^|[^a-z])cooling[_ -]?degree[_ -]?days([^a-z]|$)/i,
  },
  corn_heat_units: {
    family: "growing",
    label: "Corn Heat Units",
    unit: "CHU",
    semantics: "annual mean daily corn heat units",
    match: /(^|[^a-z])corn[_ -]?heat[_ -]?units([^a-z]|$)/i,
  },
  cyclone: {
    family: "cyclone",
    label: "Cyclone",
    unit: "m/s",
    semantics: "maximum wind gust sustained for more than one minute",
    match: /cyclone|hurricane|typhoon/i,
  },
  daily_freezethaw_cycles: {
    family: "freezethaw",
    label: "Freeze Thaw Cycles",
    unit: "days",
    semantics: "annual count of daily freeze-thaw cycles",
    match: /freeze[_ ]?thaw|frz[_ ]?thw|dlyfrzthw/i,
  },
  dc: {
    family: "fire",
    label: "Maximum Drought Code",
    unit: "",
    semantics: "annual maximum Drought Code",
    match: /(^|[^a-z])dc([^a-z]|$)/i,
  },
  dmc: {
    family: "fire",
    label: "Maximum Duff Moisture Code",
    unit: "",
    semantics: "annual maximum Duff Moisture Code",
    match: /(^|[^a-z])dmc([^a-z]|$)/i,
  },
  dry_days: {
    family: "dry",
    label: "Dry Days",
    unit: "days",
    semantics: "annual count of dry days",
    match: /(^|[^a-z])dry[_ -]?days([^a-z]|$)/i,
  },
  dtr: {
    family: "temperature",
    label: "Mean Diurnal Temperature Range",
    unit: "K",
    semantics: "annual mean diurnal temperature range",
    match: /(^|[^a-z])dtr([^a-z]|$)/i,
  },
  dtrmax: {
    family: "temperature",
    label: "Maximum Diurnal Temperature Range",
    unit: "K",
    semantics: "annual maximum diurnal temperature range",
    match: /(^|[^a-z])dtrmax([^a-z]|$)/i,
  },
  dtrvar: {
    family: "temperature",
    label: "Mean Absolute Day-to-Day Diurnal Temperature-Range Variation",
    unit: "K",
    semantics:
      "annual mean absolute day-to-day diurnal temperature-range variation",
    match: /(^|[^a-z])dtrvar([^a-z]|$)/i,
  },
  etr: {
    family: "temperature",
    label: "Extreme Temperature Range",
    unit: "K",
    semantics: "annual extreme temperature range",
    match: /(^|[^a-z])etr([^a-z]|$)/i,
  },
  ffmc: {
    family: "fire",
    label: "Maximum Fine Fuel Moisture Code",
    unit: "",
    semantics: "annual maximum Fine Fuel Moisture Code",
    match: /(^|[^a-z])ffmc([^a-z]|$)/i,
  },
  frost_days: {
    family: "cold",
    label: "Extreme Cold",
    unit: "days",
    semantics: "annual count of frost days",
    match: /frost[_ ]?days|(^|[^a-z])fd([^a-z]|$)/i,
  },
  fwi: {
    family: "fire",
    label: "Wildfire",
    unit: "",
    semantics: "annual maximum Fire Weather Index",
    match: /fwi|fire[_ ]?weather|wildfire/i,
  },
  growing_degree_days: {
    family: "growing",
    label: "Growing Degree-Day Accumulation",
    unit: "K days",
    semantics: "annual growing degree-day accumulation",
    match: /(^|[^a-z])growing[_ -]?degree[_ -]?days([^a-z]|$)/i,
  },
  heat_index: {
    family: "temperature",
    label: "Daily Heat Index",
    unit: "degC",
    semantics: "daily heat index",
    match: /(^|[^a-z])heat[_ -]?index([^a-z]|$)/i,
  },
  heat_wave_frequency: {
    family: "heat_wave",
    label: "Heat-Wave Events",
    unit: "events",
    semantics: "annual count of heat-wave events",
    match: /(^|[^a-z])heat[_ -]?wave[_ -]?frequency([^a-z]|$)/i,
  },
  heat_wave_index: {
    family: "heat_wave",
    label: "Heat-Wave-Index Days",
    unit: "days",
    semantics: "annual total days in qualifying heat-wave-index events",
    match: /(^|[^a-z])heat[_ -]?wave[_ -]?index([^a-z]|$)/i,
  },
  heat_wave_max_length: {
    family: "heat_wave",
    label: "Maximum Heat-Wave Event Length",
    unit: "days",
    semantics: "annual maximum heat-wave event length",
    match: /(^|[^a-z])heat[_ -]?wave[_ -]?max[_ -]?length([^a-z]|$)/i,
  },
  heat_wave_total_length: {
    family: "heat_wave",
    label: "Heat-Wave Events Days",
    unit: "days",
    semantics: "annual total days in heat-wave events",
    match: /(^|[^a-z])heat[_ -]?wave[_ -]?total[_ -]?length([^a-z]|$)/i,
  },
  heating_degree_days: {
    family: "heat",
    label: "Heating Degree-Day Accumulation",
    unit: "K days",
    semantics: "annual heating degree-day accumulation",
    match: /(^|[^a-z])heating[_ -]?degree[_ -]?days([^a-z]|$)/i,
  },
  hot_days: {
    family: "heat",
    label: "Extreme Heat",
    unit: "days",
    semantics: "annual count of hot days",
    match: /hot[_ ]?days/i,
  },
  hot_spell_frequency: {
    family: "heat_wave",
    label: "Hot-Spell Events",
    unit: "events",
    semantics: "annual count of hot-spell events",
    match: /(^|[^a-z])hot[_ -]?spell[_ -]?frequency([^a-z]|$)/i,
  },
  hot_spell_max_length: {
    family: "heat_wave",
    label: "Maximum Hot-Spell Length",
    unit: "days",
    semantics: "annual maximum hot-spell length",
    match: /(^|[^a-z])hot[_ -]?spell[_ -]?max[_ -]?length([^a-z]|$)/i,
  },
  humidex: {
    family: "temperature",
    label: "Daily Humidex",
    unit: "degC",
    semantics: "daily humidex",
    match: /(^|[^a-z])humidex([^a-z]|$)/i,
  },
  ice_days: {
    family: "cold",
    label: "Ice Days",
    unit: "days",
    semantics: "annual count of ice days",
    match: /(^|[^a-z])ice[_ -]?days([^a-z]|$)/i,
  },
  inundation: {
    family: "flood",
    label: "Inundation",
    unit: "m",
    semantics:
      "projected change in sea level relative to a historical baseline",
    match: /inundation/i,
  },
  isi: {
    family: "fire",
    label: "Maximum Initial Spread Index",
    unit: "",
    semantics: "annual maximum Initial Spread Index",
    match: /(^|[^a-z])isi([^a-z]|$)/i,
  },
  liquidprcptot: {
    family: "water",
    label: "Liquid Precipitation",
    unit: "mm",
    semantics: "annual total liquid precipitation",
    match: /(^|[^a-z])liquidprcptot([^a-z]|$)/i,
  },
  max_consecutive_dry_days: {
    family: "dry",
    label: "Maximum Consecutive Dry Days",
    unit: "days",
    semantics: "annual maximum consecutive dry days",
    match: /(^|[^a-z])max[_ -]?consecutive[_ -]?dry[_ -]?days([^a-z]|$)/i,
  },
  maximum_consecutive_frost_days: {
    family: "cold",
    label: "Maximum Consecutive Frost Days",
    unit: "days",
    semantics: "annual maximum consecutive frost days",
    match: /(^|[^a-z])maximum[_ -]?consecutive[_ -]?frost[_ -]?days([^a-z]|$)/i,
  },
  maximum_consecutive_wet_days: {
    family: "water",
    label: "Maximum Consecutive Wet Days",
    unit: "days",
    semantics: "annual maximum consecutive wet days",
    match: /(^|[^a-z])maximum[_ -]?consecutive[_ -]?wet[_ -]?days([^a-z]|$)/i,
  },
  pet: {
    family: "dry",
    label: "Daily Potential Evapotranspiration",
    unit: "mm/day",
    semantics: "daily potential evapotranspiration",
    match: /(^|[^a-z])pet([^a-z]|$)/i,
  },
  prcptot: {
    family: "water",
    label: "Precipitation",
    unit: "mm",
    semantics: "annual total precipitation",
    match: /(^|[^a-z])prcptot([^a-z]|$)/i,
  },
  rflood: {
    family: "flood",
    label: "Riverine Flood",
    unit: "m",
    semantics: "riverine flood inundation depth",
    match: /riverine|rflood/i,
  },
  rx1day: {
    family: "water",
    label: "Extreme Precipitation",
    unit: "mm/day",
    semantics: "annual maximum one-day precipitation",
    match: /rx1day|one-day precipitation|maximum_1day/i,
  },
  rx5day: {
    family: "water",
    label: "Maximum Five-Day Precipitation",
    unit: "mm",
    semantics: "annual maximum five-day precipitation",
    match: /rx5day|five-day precipitation/i,
  },
  sdii: {
    family: "water",
    label: "Mean Precipitation on Wet Days",
    unit: "mm/day",
    semantics: "annual mean precipitation on wet days",
    match: /(^|[^a-z])sdii([^a-z]|$)/i,
  },
  slr: {
    family: "sea",
    label: "Inundation",
    unit: "m",
    semantics:
      "projected change in sea level relative to a historical baseline",
    match: /sea[_ ]?level|(^|[^a-z])slr([^a-z]|$)/i,
  },
  solidprcptot: {
    family: "water",
    label: "Solid Precipitation",
    unit: "mm",
    semantics: "annual total solid precipitation",
    match: /(^|[^a-z])solidprcptot([^a-z]|$)/i,
  },
  spei: {
    family: "dry",
    label: "Standardized Precipitation-Evapotranspiration Index",
    unit: "",
    semantics: "standardized precipitation-evapotranspiration index",
    match: /(^|[^a-z])spei([^a-z]|$)/i,
  },
  summer_days: {
    family: "heat",
    label: "Summer Days",
    unit: "days",
    semantics: "annual count of summer days",
    match: /(^|[^a-z])summer[_ -]?days([^a-z]|$)/i,
  },
  tg_max: {
    family: "temperature",
    label: "Maximum Daily Mean Temperature",
    unit: "K",
    semantics: "annual maximum daily mean temperature",
    match: /(^|[^a-z])tg[_ -]?max([^a-z]|$)/i,
  },
  tg_mean: {
    family: "temperature",
    label: "Mean Daily Mean Temperature",
    unit: "K",
    semantics: "annual mean daily mean temperature",
    match: /(^|[^a-z])tg[_ -]?mean([^a-z]|$)/i,
  },
  tg_min: {
    family: "cold",
    label: "Minimum Daily Mean Temperature",
    unit: "K",
    semantics: "annual minimum daily mean temperature",
    match: /(^|[^a-z])tg[_ -]?min([^a-z]|$)/i,
  },
  tn_max: {
    family: "temperature",
    label: "Maximum Daily Minimum Temperature",
    unit: "K",
    semantics: "annual maximum daily minimum temperature",
    match: /(^|[^a-z])tn[_ -]?max([^a-z]|$)/i,
  },
  tn_mean: {
    family: "temperature",
    label: "Mean Daily Minimum Temperature",
    unit: "K",
    semantics: "annual mean daily minimum temperature",
    match: /(^|[^a-z])tn[_ -]?mean([^a-z]|$)/i,
  },
  tn_min: {
    family: "cold",
    label: "Minimum Daily Minimum Temperature",
    unit: "K",
    semantics: "annual minimum daily minimum temperature",
    match: /(^|[^a-z])tn[_ -]?min([^a-z]|$)/i,
  },
  tropical_nights: {
    family: "tropical",
    label: "Tropical Nights",
    unit: "days",
    semantics: "annual count of tropical nights",
    match: /(^|[^a-z])tropical[_ -]?nights([^a-z]|$)/i,
  },
  tx_max: {
    family: "temperature",
    label: "Maximum Daily Maximum Temperature",
    unit: "K",
    semantics: "annual maximum daily maximum temperature",
    match: /(^|[^a-z])tx[_ -]?max([^a-z]|$)/i,
  },
  tx_mean: {
    family: "temperature",
    label: "Mean Daily Maximum Temperature",
    unit: "K",
    semantics: "annual mean daily maximum temperature",
    match: /(^|[^a-z])tx[_ -]?mean([^a-z]|$)/i,
  },
  tx_min: {
    family: "cold",
    label: "Minimum Daily Maximum Temperature",
    unit: "K",
    semantics: "annual minimum daily maximum temperature",
    match: /(^|[^a-z])tx[_ -]?min([^a-z]|$)/i,
  },
  water_budget: {
    family: "water",
    label: "Daily Precipitation minus Potential Evapotranspiration Flux",
    unit: "kg m-2 s-1",
    semantics: "daily precipitation minus potential evapotranspiration flux",
    match: /(^|[^a-z])water[_ -]?budget([^a-z]|$)/i,
  },
  wbgt: {
    family: "temperature",
    label: "Daily Wet-Bulb Globe Temperature",
    unit: "K",
    semantics: "daily wet-bulb globe temperature",
    match: /(^|[^a-z])wbgt([^a-z]|$)/i,
  },
  wet_days: {
    family: "water",
    label: "Wet Days",
    unit: "days",
    semantics: "annual count of wet days",
    match: /(^|[^a-z])wet[_ -]?days([^a-z]|$)/i,
  },
  wind_max_daily_max: {
    family: "wind",
    label: "Extreme Wind",
    unit: "m/s",
    semantics: "annual maximum daily maximum wind speed",
    match: /wind[_ ]?(speed|gust|max)/i,
  },
  wind_max_daily_mean: {
    family: "wind",
    label: "Maximum Daily Mean Wind Speed",
    unit: "m/s",
    semantics: "annual maximum daily mean wind speed",
    match: /(^|[^a-z])wind[_ -]?max[_ -]?daily[_ -]?mean([^a-z]|$)/i,
  },
  windchill: {
    family: "cold_spell",
    label: "Mean Wind Chill",
    unit: "degC",
    semantics: "annual mean wind chill",
    match: /(^|[^a-z])windchill([^a-z]|$)/i,
  },
};

const HAZARD_ENTRIES: (HazardInfo & { id: string })[] = Object.entries(
  HAZARD_UNIT_SEMANTICS,
).map(([id, info]) => ({ id, ...info }));

const HAZARD_BY_SEMANTICS = new Map<string, HazardInfo & { id: string }>();
for (const h of HAZARD_ENTRIES) {
  const sem = h.semantics?.toLowerCase();
  if (sem && !HAZARD_BY_SEMANTICS.has(sem)) HAZARD_BY_SEMANTICS.set(sem, h);
}

const HAZARD_BY_LENGTH = [...HAZARD_ENTRIES].sort(
  (x, y) => y.id.length - x.id.length,
);

/**
 * The hazard a layer describes: an exact value_semantics, then an exact id
 * (visKey, layer id), then the loose `match` patterns, longest id first so
 * `dtrmax` is tried before `dtr`. undefined when nothing is known; a known
 * unitless hazard has unit "".
 */
export function hazardFor(
  semantics: string | undefined,
  ...names: (string | undefined)[]
): (HazardInfo & { id: string }) | undefined {
  const sem = semantics?.trim().toLowerCase();
  if (sem) {
    const bySem = HAZARD_BY_SEMANTICS.get(sem);
    if (bySem) return bySem;
  }
  // Several names can each be an id; the table's own order decides which hazard wins, as it always has.
  const lowered = names.flatMap((n) => (n ? [n.toLowerCase()] : []));
  if (lowered.length) {
    const byId = HAZARD_ENTRIES.find((h) => lowered.includes(h.id));
    if (byId) return byId;
  }
  if (semantics) {
    const bySemMatch = HAZARD_BY_LENGTH.find((h) => h.match?.test(semantics));
    if (bySemMatch) return bySemMatch;
  }
  const joined = names.filter(Boolean).join(" ");
  if (joined) {
    return HAZARD_BY_LENGTH.find((h) => h.match?.test(joined));
  }
  return undefined;
}

/**
 * Words that make a key or alias a count of things, not a measurement: plural
 * hazards ("cyclones", "floods", "heat waves", "cold spells", "wildfires"),
 * "events", and count / number words. The hazard table's unit (e.g. m/s for
 * `cyclone`, m for the floods) describes the hazard's intensity, so a count of
 * them gets no unit and shows as a plain number.
 */
const COUNT_LABEL =
  /(^|[^a-z])(cyclones|hurricanes|typhoons|storms|floods|inundations|wildfires|fires|heat[_ -]?waves|cold[_ -]?spells|hot[_ -]?spells|events|counts?|number|num|nr)([^a-z]|$)/i;

/** True when any of the texts (key, alias, semantics) reads as a count. */
export const isCountLabel = (...texts: (string | undefined)[]): boolean =>
  texts.some((t) => Boolean(t) && COUNT_LABEL.test(t as string));

/** The unit declared for `key` in a layer's `fieldInfo` ("" = unitless), if any. */
export function fieldUnit(
  info: Record<string, FieldInfo> | undefined,
  key: string | undefined,
): string | undefined {
  const unit = key ? info?.[key]?.unit : undefined;
  return unit === undefined ? undefined : unit.trim();
}

/**
 * The unit to show for a layer, or undefined for a count. A unit that is
 * itself a count word ("hurricanes") is dropped, and so is the hazard table's
 * unit when the layer's title, key, semantics or `labels` read as a count
 * ("Hurricanes within 50 km"). A different unit set on the layer stays.
 */
export function displayUnit(
  layer: {
    fieldInfo?: Record<string, FieldInfo>;
    unit?: string;
    title?: string;
    visKey?: string;
    semantics?: string;
    id?: string;
  },
  ...labels: (string | undefined)[]
): string | undefined {
  // A unit declared for the key in `fieldInfo` is final: no guessing.
  const declared = fieldUnit(layer.fieldInfo, layer.visKey);
  if (declared !== undefined) return declared || undefined;
  const unit = layer.unit?.trim();
  if (!unit || isCountLabel(unit)) return undefined;
  const isCount = isCountLabel(
    layer.title,
    layer.visKey,
    layer.semantics,
    ...labels,
  );
  return isCount &&
    unit === hazardFor(layer.semantics, layer.visKey, layer.id)?.unit
    ? undefined
    : unit;
}

/** Family of a hazard: from the table, else the broad name patterns. */
export function familyFor(
  semantics: string | undefined,
  ...names: (string | undefined)[]
): HazardFamily | undefined {
  const known = hazardFor(semantics, ...names)?.family;
  if (known) return known;
  return genericRuleFor(semantics, ...names)?.family;
}

/** The first broad name pattern a layer's semantics / field names match. */
function genericRuleFor(
  semantics: string | undefined,
  ...names: (string | undefined)[]
) {
  const text = [semantics, ...names].filter(Boolean).join(" ");
  return GENERIC_FAMILY_RULES.find((r) => r.match.test(text));
}

type VisKeyRule = {
  /** Field names (keys) this rule applies to. */
  match: RegExp;
  /** Legend title; receives the chosen field name. */
  title: (key: string) => string;
  unit?: string;
  colorScheme: readonly string[];
  legendScale?: LegendScaleKind;
  /** Fixed legend extent. */
  min?: number;
  max?: number;
  percent?: boolean;
};

/** Percentile field keys: perc_50, p95, percentile_90, max_perc_95, tx_p50, ... (not rp25 / ssp245) */
export const PERCENTILE_KEY = /(^|[^a-z])(perc(entile)?|p)[_ -]?\d+/i;

/** 1 -> "1st", 22 -> "22nd", 95 -> "95th", 11 -> "11th". */
const ordinal = (n: number) => {
  const v = n % 100;
  const suffix =
    v >= 11 && v <= 13
      ? "th"
      : (({ 1: "st", 2: "nd", 3: "rd" } as Record<number, string>)[n % 10] ??
        "th");
  return `${n}${suffix}`;
};

/** Qualifier words a percentile key may carry in front of (or after) the number. */
const PERCENTILE_QUALIFIERS = ["max", "mean", "min", "median", "avg"];

/** Period words a key may carry (tx_max_early, fwi_change): early, late, change. */
const PERIOD_QUALIFIERS = ["early", "late", "change"];

/** " Late" for a key carrying a period word, else "". Kept on titles like max/min. */
export function periodSuffix(key: string): string {
  const words = key.toLowerCase().split(/[^a-z]+/);
  const found = PERIOD_QUALIFIERS.filter((q) => words.includes(q));
  return found.length
    ? ` ${found.map((q) => q.charAt(0).toUpperCase() + q.slice(1)).join(" ")}`
    : "";
}

/**
 * Title for a percentile field: "perc_95" -> "95th Percentile Projection";
 * qualifiers found in the key (max, mean, min, ...) go before it:
 * "max_perc_95" -> "Max 95th Percentile Projection".
 */
export function percentileTitle(key: string): string {
  const n = Number(
    key.match(/(?:^|[^a-z])(?:perc(?:entile)?|p)[_ -]?(\d+)/i)?.[1],
  );
  const words = key.toLowerCase().split(/[^a-z]+/);
  const qualifiers = PERCENTILE_QUALIFIERS.filter((q) => words.includes(q)).map(
    (q) => q.charAt(0).toUpperCase() + q.slice(1),
  );
  return (
    [...qualifiers, `${ordinal(n)} Percentile Projection`].join(" ") +
    periodSuffix(key)
  );
}

/**
 * Risk value keys read by Visual Eyes' asset map (`asset-map.tsx`): scores are
 * 0–1 fractions shown as 0–100%, coloured by an equal-interval scale. `dcr_score` has
 * its own ramp; the impact metrics share another. Only used with `crcData`.
 */
export const CRC_RISK_RULES: VisKeyRule[] = [
  {
    match: /^dcr_score$/i,
    title: () => "Downside Likelihood",
    colorScheme: CLIMATE_RISK_COLOURS,
    legendScale: "equal-interval",
    min: 0,
    max: 1,
    percent: true,
  },
  {
    match: /^c?var_\d+$/i,
    title: () => "Tail Risk Asset Damage",
    colorScheme: IMPACT_CLIMATE_RISK_COLOURS,
    legendScale: "equal-interval",
    min: 0,
    max: 1,
    percent: true,
  },
  {
    match: /^expected_impact$/i,
    title: () => "Expected Impact Asset Damage",
    colorScheme: IMPACT_CLIMATE_RISK_COLOURS,
    legendScale: "equal-interval",
    min: 0,
    max: 1,
    percent: true,
  },
  {
    // Already 0–100 (e.g. crc-sdk example.pmtiles): unit "%" but no x100.
    match: /^risk_score$/i,
    title: () => "Risk Score",
    unit: "%",
    colorScheme: CLIMATE_RISK_COLOURS,
    legendScale: "equal-interval",
    min: 0,
    max: 100,
  },
  {
    // Any other risk value: current scheme, data-driven extent.
    match: /risk/i,
    title: (key) => humanise(key),
    colorScheme: CLIMATE_RISK_COLOURS,
    legendScale: "equal-interval",
  },
];

/** The CRC risk rule for a visKey (dcr_score, cvar_*, risk_score, ...), if any. */
export function crcRiskRuleFor(
  visKey: string | undefined,
): VisKeyRule | undefined {
  return visKey ? CRC_RISK_RULES.find((r) => r.match.test(visKey)) : undefined;
}

/** The 0–1 risk-score rule for a visKey (dcr_score, cvar_*, expected_impact), if any. */
export function percentRuleFor(
  visKey: string | undefined,
): VisKeyRule | undefined {
  return visKey
    ? CRC_RISK_RULES.find((r) => r.percent && r.match.test(visKey))
    : undefined;
}

/**
 * Ordered: the first rule that matches any numeric field wins the layer. Between
 * the generic value/depth rules and the score rule, `defaultVisStyle` colours a
 * hazard field by its family (see `familyFor`).
 */
export const VIS_KEY_RULES: VisKeyRule[] = [
  {
    // Generic RTAI value columns, e.g. value_rp25, value_rp100_ssp245. The key
    // is all we know about the data (rp25 is a return period, not a unit), so
    // its humanised form is the title.
    match: /value_rp/i,
    title: humanise,
    colorScheme: HAZARD_COLOURS.default,
  },
  {
    match: /depth/i,
    title: titleFromKey,
    unit: "m",
    colorScheme: HAZARD_COLOURS.default,
  },
  {
    match: /(^|[^a-z])(score|risk)([^a-z]|$)/i,
    title: titleFromKey,
    colorScheme: CLIMATE_RISK_COLOURS,
  },
];

/**
 * Key suffix -> display unit, from `HAZARD_UNIT_SEMANTICS` ("m", "K" as `k`,
 * "m/s" as `m_s`, "K days" as `k_days`, ...), plus `cm` and `c` / `degc` -> "℃".
 */
const UNIT_BY_SUFFIX = new Map<string, string>([
  ...Object.values(HAZARD_UNIT_SEMANTICS)
    .filter((h) => h.unit)
    .map((h): [string, string] => [
      h.unit
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, ""),
      h.unit,
    ]),
  ["cm", "cm"],
  ["c", "℃"],
  ["degc", "℃"],
]);

/** Trailing key suffixes that are a unit, longest first. */
const UNIT_SUFFIXES = [...UNIT_BY_SUFFIX.keys()].sort(
  (a, b) => b.length - a.length,
);

const UNIT_WORD = new RegExp(
  `(?:^|[^a-z0-9])(${UNIT_SUFFIXES.filter((u) => u.length > 1)
    .map((u) => u.replace(/[^a-z0-9]/g, "[^a-z0-9]?"))
    .join("|")})(?=$|[^a-z0-9])`,
  "i",
);

/**
 * A unit named anywhere in the given texts (field key, layer id, file name):
 * "frost_days_p50" -> "days", "x_mm_y" -> "mm". The first text that names one
 * wins. Single-letter units (m, K, c) only count as a key suffix, see
 * `unitFromKey`; elsewhere they are too ambiguous.
 */
export function inferUnit(
  ...texts: (string | undefined)[]
): string | undefined {
  for (const text of texts) {
    if (!text) continue;
    const suffix = unitFromKey(text)?.unit;
    if (suffix) return suffix;
    const word = UNIT_WORD.exec(text)?.[1]
      ?.toLowerCase()
      .replace(/[^a-z0-9]+/g, "_");
    const unit = word ? UNIT_BY_SUFFIX.get(word) : undefined;
    if (unit) return unit;
  }
  return undefined;
}

/**
 * Splits a unit off the end of a field key: "water_level_m" ->
 * { base: "water_level", unit: "m" }, "temp_degc" -> unit "℃". Only a suffix
 * after `_` or `-` counts, and the key must keep a name in front of it.
 */
export function unitFromKey(
  key: string,
): { base: string; unit: string } | undefined {
  const lower = key.toLowerCase();
  const suffix = UNIT_SUFFIXES.find(
    (u) =>
      lower.length > u.length + 1 &&
      (lower.endsWith(`_${u}`) || lower.endsWith(`-${u}`)),
  );
  return suffix
    ? {
        base: key.slice(0, key.length - suffix.length - 1),
        unit: UNIT_BY_SUFFIX.get(suffix)!,
      }
    : undefined;
}

/**
 * Default title from a field key, minus a trailing unit: "max_depth_m" ->
 * "Max Depth" (the unit is shown separately), "depth_rp25" -> "Depth Rp25".
 * A key that is only a unit keeps it.
 */
export function titleFromKey(key: string): string {
  return labelledKey(unitFromKey(key)?.base ?? key);
}

/**
 * Title, unit and colour ramp for a field chosen as a layer's visKey: the
 * hazard's label (+ early/late/change), unit and family colours when the key
 * names a known hazard ("tx_max_change" -> "Maximum Daily Maximum Temperature
 * Change", "K", heat ramp). A key with only a generic term or unit suffix
 * ("temperature_c", "water_level_m") gets the unit and family it implies, else
 * the default ramp; an unrecognised key gets nothing.
 */
export function visKeyTitleUnit(
  key: string,
  fieldInfo?: Record<string, FieldInfo>,
  hints: (string | undefined)[] = [],
): {
  title?: string;
  unit?: string;
  colorScheme?: readonly string[];
} {
  const keyHazard = hazardFor(undefined, key);
  // The key says nothing about a hazard: the layer id / file name may.
  const hintHazard = keyHazard
    ? undefined
    : hints.map((h) => (h ? hazardFor(undefined, h) : undefined)).find(Boolean);
  const hazard = keyHazard ?? hintHazard;
  const family = familyFor(undefined, key) ?? hazard?.family;
  const split = unitFromKey(key);
  const declared = fieldUnit(fieldInfo, key);
  const label = fieldInfo?.[key]?.label?.trim() || undefined;
  const inferred = inferUnit(key, ...hints);
  const unit =
    declared !== undefined
      ? declared || undefined
      : isCountLabel(key)
        ? undefined
        : hazard?.unit ||
          genericRuleFor(undefined, key)?.unit ||
          split?.unit ||
          inferred ||
          undefined;
  if (hazard) {
    return {
      title: label ?? (hintHazard ? hintHazard.label : labelledKey(key)),
      unit,
      colorScheme: FAMILIES[hazard.family].colour,
    };
  }
  if (family || split || inferred) {
    return {
      title: label ?? titleFromKey(key),
      unit,
      colorScheme: family ? FAMILIES[family].colour : HAZARD_COLOURS.default,
    };
  }
  return declared !== undefined || label ? { title: label, unit } : {};
}

/** "wind_speed_p95" -> "Wind Speed P95". */
export function humanise(key: string): string {
  return key
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/[_-]+/g, " ")
    .trim()
    .replace(/(^|\s)(\S)/g, (_, space, ch) => space + ch.toUpperCase());
}

/**
 * Row label for a field key with its hazard token replaced by the hazard's
 * label: "fwi_late" -> "Wildfire Late". Other words (max, early, change, ...)
 * are kept. A key with no known hazard is just humanised.
 */
export function labelledKey(key: string): string {
  const hazard = hazardFor(undefined, key);
  const m = hazard?.match?.exec(key);
  if (!hazard || !m || !m[0]) return humanise(key);
  const lead = m[0].match(/^[^a-z]*/i)?.[0] ?? "";
  const trail = m[0].match(/[^a-z]*$/i)?.[0] ?? "";
  return humanise(
    key.slice(0, m.index) +
      lead +
      hazard.label +
      trail +
      key.slice(m.index + m[0].length),
  );
}

const isNumeric = (type: string) => /number|int|float|double/i.test(type);

/** Coordinate fields: numeric, but never a value to colour or size by. */
export const COORDINATE_KEY = /^(lat|latitude|lon|lng|long|longitude)$/i;

/**
 * Picks a layer's default `visKey` and the styling that goes with it. Among the
 * fields a rule matches it takes the first in natural order (rp25 before rp100).
 * Returns nothing when no rule matches, leaving the layer uncoloured.
 */
export function defaultVisStyle(
  fields: Record<string, string>,
  isIdKey: (key: string) => boolean,
  crcData = true,
  hints: (string | undefined)[] = [],
): MapLayerStyle {
  const numeric = Object.entries(fields)
    .filter(
      ([key, type]) =>
        isNumeric(type) && !isIdKey(key) && !COORDINATE_KEY.test(key),
    )
    .map(([key]) => key)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const [valueRule, depthRule, percentileRule, ...scoreRules] = VIS_KEY_RULES;
  const byRule = (rules: VisKeyRule[]): MapLayerStyle | undefined => {
    for (const rule of rules) {
      const visKey = numeric.find((key) => rule.match.test(key));
      if (visKey) {
        return {
          visKey,
          title: rule.title(visKey),
          unit: rule.unit,
          colorScheme: rule.colorScheme,
          legendScale: rule.legendScale,
          min: rule.min,
          max: rule.max,
          percent: rule.percent,
        };
      }
    }
  };
  // Hazard fields: colour by family, unit from the table (undefined if unknown).
  const byHazard = (): MapLayerStyle | undefined => {
    for (const key of numeric) {
      const family = familyFor(undefined, key);
      if (family) {
        // A depth/value column keeps its own title ("Depth (RP25)") and unit.
        const generic = [valueRule, depthRule, percentileRule].find((r) =>
          r.match.test(key),
        );
        return {
          visKey: key,
          // The hazard's name when known; else the rp / percentile / key title.
          title: hazardFor(undefined, key)?.label
            ? `${hazardFor(undefined, key)?.label}${periodSuffix(key)}`
            : (generic ?? { title: titleFromKey }).title(key),
          unit: isCountLabel(key)
            ? undefined
            : hazardFor(undefined, key)?.unit ||
              generic?.unit ||
              genericRuleFor(undefined, key)?.unit ||
              unitFromKey(key)?.unit ||
              undefined,
          colorScheme: FAMILIES[family].colour,
        };
      }
    }
  };
  // A field whose key ends in a unit ("water_level_m"): last resort, so the
  // rules above keep priority. Title and unit come from the key.
  const byUnitSuffix = (): MapLayerStyle | undefined => {
    for (const key of numeric) {
      const split = unitFromKey(key);
      if (split) {
        return {
          visKey: key,
          title: titleFromKey(key),
          unit: split.unit,
          colorScheme: HAZARD_COLOURS.default,
        };
      }
    }
  };
  // Field names say nothing, but the layer's id or the file's name may name a
  // hazard ("rflood_rp50", "global_frost_days_building_points.pmtiles"):
  // colour and unit come from that hazard, the field is the first numeric one.
  // The first hint that names a hazard wins.
  const byHint = (): MapLayerStyle | undefined => {
    if (numeric.length === 0) return undefined;
    const visKey = numeric[0];
    for (const hint of hints) {
      const hazard = hint ? hazardFor(undefined, hint) : undefined;
      const family = hint ? familyFor(undefined, hint) : undefined;
      if (hazard && family) {
        // A count (building_count) is not the hazard's measurement: no unit,
        // and it keeps its own title; the hazard still sets the colours.
        const isCount = isCountLabel(visKey);
        return {
          visKey,
          title: isCount ? titleFromKey(visKey) : hazard.label,
          // The hazard's unit; else one named by the key or a hint.
          unit: isCount
            ? undefined
            : hazard.unit || inferUnit(visKey, ...hints),
          colorScheme: FAMILIES[family].colour,
        };
      }
    }
    // No hazard, but a hint or the key may still name a unit ("..._days_...").
    const unit = inferUnit(visKey, ...hints);
    return unit
      ? {
          visKey,
          title: titleFromKey(visKey),
          unit,
          colorScheme: HAZARD_COLOURS.default,
        }
      : undefined;
  };
  // Risk scores first, then known hazards, then the generic value/depth/score
  // rules, then any field ending in a unit, then the layer id / file name hints.
  return (
    (crcData ? byRule(CRC_RISK_RULES) : undefined) ??
    byHazard() ??
    byRule([valueRule, depthRule, percentileRule, ...scoreRules]) ??
    byUnitSuffix() ??
    byHint() ??
    {}
  );
}

/**
 * Last resort when no rule fits: the first numeric field (id-like keys aside),
 * default colours.
 */
export function firstNumericStyle(
  fields: Record<string, string>,
  isIdKey: (key: string) => boolean,
  hints: (string | undefined)[] = [],
): MapLayerStyle {
  const visKey = Object.entries(fields).find(
    ([key, type]) =>
      isNumeric(type) && !isIdKey(key) && !COORDINATE_KEY.test(key),
  )?.[0];
  return visKey
    ? {
        visKey,
        title: titleFromKey(visKey),
        unit: inferUnit(visKey, ...hints),
        colorScheme: HAZARD_COLOURS.default,
      }
    : {};
}

/**
 * Feature properties never listed in the tooltip (case-insensitive): `common`
 * for every layer, plus extra keys per layer kind. A layer that sets
 * `tooltip.valueKeys` lists exactly what it asks for and ignores this.
 */
export const TOOLTIP_HIDDEN_KEYS: {
  common: readonly string[];
  point: readonly string[];
  line: readonly string[];
  polygon: readonly string[];
  h3: readonly string[];
} = {
  common: ["source_path", "crop_code"],
  point: [],
  line: [],
  polygon: [],
  h3: ["longitude", "latitude"],
};

/**
 * Hazard icon for the tooltip, by the hazard name read from the layer
 * (`semantics`, title, visKey or id): the hazard's own `icon`, else its
 * family's. Same icons as Visual Eyes' risk factors. No match means no icon
 * and no swatch.
 */
export function hazardIconFor(
  ...names: (string | undefined)[]
): IconType | undefined {
  const [semantics, ...rest] = names;
  const hazard = hazardFor(semantics, ...rest);
  if (hazard?.icon) return hazard.icon;
  const family = familyFor(semantics, ...rest);
  return family ? FAMILIES[family].icon : undefined;
}
