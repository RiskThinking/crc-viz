import { scaleQuantile } from "d3-scale";
import { type RefObject, useLayoutEffect, useRef, useState } from "react";
import type { IconType } from "react-icons";
import type { BaseMapUiStyle } from "./base-map";
import { getLabelColour } from "./colour";
import { Z_INDEX } from "./theme";
import {
  CLIMATE_RISK_COLOURS,
  IMPACT_CLIMATE_RISK_COLOURS,
} from "../crc-map/crc-defaults";
import {
  ASSET_LAYER_ID,
  BUILDING_COUNT_KEY,
  formatTooltipArea,
  formatTooltipCoordinate,
  isTooltipAreaKey,
} from "./tooltip-format";

/** Tailwind `md` breakpoint. */
const MD_BREAKPOINT_PX = 768;

const useIsMdUp = (): boolean => {
  const [isMdUp, setIsMdUp] = useState(
    () =>
      typeof window !== "undefined" &&
      (typeof window.matchMedia === "function"
        ? window.matchMedia(`(min-width: ${MD_BREAKPOINT_PX}px)`).matches
        : window.innerWidth >= MD_BREAKPOINT_PX),
  );
  useLayoutEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") {
      return;
    }
    const query = window.matchMedia(`(min-width: ${MD_BREAKPOINT_PX}px)`);
    const update = () => setIsMdUp(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return isMdUp;
};

/** Minimal pick shape for tooltip layout + values (Deck `PickingInfo` or MapLibre synthetic pick). */
type MapTooltipPickInfo = {
  x?: number;
  y?: number;
  coordinate?: number[];
  layer?: { id?: string } | null;
  object?: {
    properties?: Record<string, unknown> | null;
    [key: string]: unknown;
  } | null;
};

const TOOLTIP_OFFSET = 15;
const TOOLTIP_X_OFFSET = 12;
const TOOLTIP_Y_OFFSET = 17;

const getTooltipOffset = ({
  info,
  viewportWidth,
  viewportHeight,
  tooltipWidth,
  tooltipHeight,
  tooltipMaxWidth,
}: {
  info: MapTooltipPickInfo;
  viewportWidth: number;
  viewportHeight: number;
  tooltipWidth: number;
  tooltipHeight: number;
  tooltipMaxWidth: number;
}): { xOffset: number; yOffset: number } => {
  const x = info.x ?? 0;
  const y = info.y ?? 0;

  let xOffset = 0;
  if (tooltipWidth) {
    if (viewportWidth - x - TOOLTIP_OFFSET >= tooltipMaxWidth) {
      xOffset = x;
    } else if (x >= tooltipMaxWidth + TOOLTIP_OFFSET) {
      xOffset = x - tooltipWidth - TOOLTIP_OFFSET;
    } else {
      xOffset = Math.max(
        0,
        Math.min(x, viewportWidth - tooltipWidth - TOOLTIP_X_OFFSET),
      );
    }
  }

  let yOffset = 0;
  if (tooltipHeight) {
    if (viewportHeight - y - TOOLTIP_OFFSET >= tooltipHeight) {
      yOffset = y;
    } else if (y >= tooltipHeight + TOOLTIP_OFFSET) {
      yOffset = y - tooltipHeight - TOOLTIP_OFFSET;
    } else {
      // Fits neither below nor above the cursor: follow the cursor, clamped to the map.
      yOffset = Math.max(
        0,
        Math.min(y, viewportHeight - tooltipHeight - TOOLTIP_Y_OFFSET),
      );
    }
  }

  return { xOffset, yOffset };
};

const useDimensions = (
  ref: RefObject<HTMLDivElement | null>,
  info: MapTooltipPickInfo,
) => {
  const [{ width, height }, setTooltipDimensions] = useState({
    width: 0,
    height: 0,
  });

  useLayoutEffect(() => {
    if (info && ref.current) {
      const { width, height } = ref.current.getBoundingClientRect();
      setTooltipDimensions((prev) =>
        prev.width === width && prev.height === height ? prev : { width, height },
      );
    }
  }, [info, ref]);

  return { width, height };
};

type FormatValue = (d: string | number) => string | number;

type Props = {
  info: MapTooltipPickInfo;
  viewportWidth: number;
  viewportHeight: number;
  valueKeys: string[];
  /** Inverted from basemap for contrast (see `getBaseMapTooltipStyle`). */
  uiStyle?: BaseMapUiStyle;
  /** Selected pathway id, shown as a context chip. */
  pathway?: string | null;
  /** Display names keyed by pathway id; falls back to the id. */
  pathwayLabels?: Record<string, string>;
  /** Selected horizon (e.g. a year), shown as a context chip. */
  horizon?: string | number | null;
  keyAliases?: { [key: string]: string } | undefined;
  formatValues?: { [key: string]: FormatValue } | undefined;
  /** Explicit map colours for metric swatches that do not use the climate-score scales. */
  swatchColours?: { [key: string]: string } | undefined;
  /** Optional colour marker displayed beside the tooltip title. */
  titleSwatchColour?: string | undefined;
  /** Where the colour marker and icon sit when there is a supertitle. Defaults to the title. */
  titleSwatchPlacement?: "title" | "supertitle";
  /** Risk-factor icon drawn inside the title colour marker. */
  titleIcon?: IconType | undefined;
  /** Ink colour for `titleIcon`. Callers that show a hazard swatch pass this. */
  titleIconColour?: string | undefined;
  /** Header title. When set, value rows stay in the body instead of becoming the title. */
  title?: string | undefined;
  /** Line above the title. Asset hazard hover uses this for the asset name. */
  supertitle?: string | undefined;
  /** Pathway and horizon chips. Province hover passes false so only the name remains. */
  showContextChips?: boolean;
  /** Rows whose key or label says pathway/horizon become chips. Pass false to keep them as table rows. */
  rowChips?: boolean;
  /** Keys that must render in the footer even when they normally qualify as a title. */
  footerKeys?: string[] | undefined;
  /** "inline" joins footer parts with dots; "table" shows a left-aligned key column and a right-aligned value column. */
  footerLayout?: "inline" | "table";
  /** Show the footer's rows (the "table" or "inline" list). Default true; the Lat/Lon line is separate. */
  showFooterRows?: boolean;
  /** Point coordinates (e.g. from the feature's own latitude/longitude fields) for the Lat/Lon footer line. */
  coordinates?: { lat: number; lng: number } | null;
};

type ThemeTokens = {
  shell: string;
  title: string;
  muted: string;
  value: string;
  baseline: string;
  baselineMuted: string;
  chip: string;
  rule: string;
};

const THEME: Record<BaseMapUiStyle, ThemeTokens> = {
  dark: {
    shell:
      "bg-black/92 text-neutrals-light-gray border-white/12 shadow-[0_18px_50px_rgba(0,0,0,0.45)]",
    title: "text-neutrals-light-gray",
    muted: "text-neutrals-mid-gray",
    value: "text-neutrals-light-gray",
    baseline: "text-neutrals-light-gray",
    baselineMuted: "text-neutrals-mid-gray",
    chip: "border-white/15 bg-white/8 text-neutrals-light-gray",
    rule: "border-white/10",
  },
  light: {
    shell:
      "bg-white/94 text-neutrals-darker-gray border-black/8 shadow-[0_18px_50px_rgba(24,0,17,0.22)]",
    title: "text-neutrals-darker-gray",
    muted: "text-neutrals-dark-gray",
    value: "text-neutrals-darker-gray",
    baseline: "text-neutrals-darker-gray",
    baselineMuted: "text-neutrals-dark-gray",
    chip: "border-black/10 bg-black/[0.04] text-neutrals-darker-gray",
    rule: "border-black/8",
  },
};

const METRIC_SIZE = {
  primary: {
    value: "text-[28px] font-semibold leading-none tracking-tight tabular-nums",
    unit: "text-[13px] font-semibold tracking-[0.02em]",
    valueTone: "value",
    labelTone: "muted",
  },
  secondary: {
    value: "text-[18px] font-semibold leading-none tracking-tight tabular-nums",
    unit: "text-[10px] font-medium tracking-[0.02em]",
    valueTone: "baseline",
    labelTone: "baselineMuted",
  },
} as const satisfies Record<
  string,
  {
    value: string;
    unit: string;
    valueTone: keyof ThemeTokens;
    labelTone: keyof ThemeTokens;
  }
>;

type MetricSize = keyof typeof METRIC_SIZE;

function Chip({ label, className }: { label: string; className: string }) {
  return (
    <span
      className={`rounded border px-2 py-1 text-[9px] font-bold uppercase tracking-[0.06em] ${className}`}
    >
      {label}
    </span>
  );
}

function displayValue(
  key: string,
  raw: unknown,
  formatValues: Props["formatValues"],
): string {
  if (raw == null || raw === "") return "";
  if (
    formatValues?.[key] &&
    (typeof raw === "string" || typeof raw === "number")
  ) {
    const formatted = formatValues[key](raw);
    return formatted == null || formatted === "" ? "" : String(formatted);
  }
  if (
    isTooltipAreaKey(key) &&
    (typeof raw === "string" || typeof raw === "number")
  ) {
    return formatTooltipArea(raw);
  }
  if (typeof raw === "string" || typeof raw === "number") return String(raw);
  return "";
}

/** Lat/lon for building polygons, same formatting the hazard tooltip used. */
function assetCoordinateLabel(
  info: MapTooltipPickInfo,
): { lat: string; lng: string } | null {
  if (info.layer?.id !== ASSET_LAYER_ID) return null;
  const lng = info.coordinate?.[0];
  const lat = info.coordinate?.[1];
  if (typeof lng !== "number" || !Number.isFinite(lng)) return null;
  if (typeof lat !== "number" || !Number.isFinite(lat)) return null;
  return {
    lat: formatTooltipCoordinate(lat),
    lng: formatTooltipCoordinate(lng),
  };
}

function splitValueUnit(formatted: string): { value: string; unit: string } {
  if (formatted === "N/A") return { value: "—", unit: "" };
  const percent = formatted.match(/^(-?[\d,]+(?:\.\d+)?)\s*(%.*)$/);
  if (percent) return { value: percent[1], unit: percent[2] };
  const spaced = formatted.match(/^(-?[\d,]+(?:\.\d+)?[kMB]?)\s+(.+)$/);
  if (spaced) return { value: spaced[1], unit: spaced[2] };
  return { value: formatted, unit: "" };
}

function rowBlob(key: string, alias: string): string {
  return `${key} ${alias}`.toLowerCase();
}

function chipKind(key: string, alias: string): "pathway" | "horizon" | null {
  const blob = rowBlob(key, alias);
  if (blob.includes("pathway")) return "pathway";
  if (blob.includes("horizon")) return "horizon";
  return null;
}

function titleRank(key: string, alias: string): number {
  const blob = rowBlob(key, alias);
  if (
    key === "assetName" ||
    key === "asset_name" ||
    blob.includes("asset name")
  ) {
    return 0;
  }
  if (blob.includes("physical hazard")) return 1;
  if (key === "admin1" || blob.includes("region")) return 2;
  if (key === "fsa" || alias.toLowerCase() === "fsa") return 3;
  return -1;
}

function isBaseline(key: string, alias: string): boolean {
  return rowBlob(key, alias).includes("baseline");
}

/** Same quantile stops as the asset-map fill, on a 0–100 score. */
const CLIMATE_SCORE_SCALE = scaleQuantile<string>()
  .domain([0, 100])
  .range([...CLIMATE_RISK_COLOURS]);
const IMPACT_SCORE_SCALE = scaleQuantile<string>()
  .domain([0, 100])
  .range([...IMPACT_CLIMATE_RISK_COLOURS]);

const SCORE_COLOUR_KEYS = new Set([
  "dcr_score",
  "expected_impact",
  "cvar_95",
  "cvar_99",
]);

function scoreSwatchColour(key: string, raw: unknown): string | null {
  if (!SCORE_COLOUR_KEYS.has(key)) return null;
  const value = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(value)) return null;
  const scale = key === "dcr_score" ? CLIMATE_SCORE_SCALE : IMPACT_SCORE_SCALE;
  return scale(Math.min(value * 100, 100)) ?? null;
}

function isFooterKey(key: string, alias: string): boolean {
  const blob = rowBlob(key, alias);
  return (
    key === "count" ||
    key === "asset_type" ||
    blob.includes("hex") ||
    blob.includes("asset type") ||
    blob.includes("physical assets")
  );
}

function FooterPart({
  rowKey,
  alias,
  value,
  theme,
}: {
  rowKey: string;
  alias: string;
  value: string;
  theme: ThemeTokens;
}) {
  if (rowKey === "count") {
    return (
      <span>
        <span className={`tabular-nums ${theme.value}`}>{value}</span> physical
        assets
      </span>
    );
  }
  if (rowKey === BUILDING_COUNT_KEY) {
    const count = Number(String(value).replace(/,/g, ""));
    const label = count === 1 ? "building" : "buildings";
    return (
      <span>
        <span className={`tabular-nums ${theme.value}`}>{value}</span> {label}
      </span>
    );
  }
  if (rowBlob(rowKey, alias).includes("hex")) {
    return <span className={`tabular-nums ${theme.value}`}>{value}</span>;
  }
  if (rowKey === "admin1") {
    return <span className={theme.value}>{value}</span>;
  }
  if (rowKey === "asset_type" || alias.toLowerCase() === "asset type") {
    return <span className={theme.value}>{value}</span>;
  }
  if (isTooltipAreaKey(rowKey)) {
    return <span className={`tabular-nums ${theme.value}`}>{value}</span>;
  }
  if (
    rowKey === "assetName" ||
    rowKey === "asset_name" ||
    alias.toLowerCase() === "asset name"
  ) {
    return <span className={theme.value}>{value}</span>;
  }
  return (
    <span>
      <span className={theme.muted}>{alias}</span>{" "}
      <span className={`tabular-nums ${theme.value}`}>{value}</span>
    </span>
  );
}

const MapTooltip = ({
  info,
  viewportWidth = 0,
  viewportHeight = 0,
  valueKeys = [],
  uiStyle = "dark",
  pathway = null,
  pathwayLabels = {},
  horizon = null,
  keyAliases = {},
  formatValues = {},
  swatchColours = {},
  titleSwatchColour,
  titleSwatchPlacement = "title",
  titleIcon: TitleIcon,
  titleIconColour,
  title: titleProp,
  supertitle,
  showContextChips = true,
  rowChips = true,
  footerKeys = [],
  footerLayout = "inline",
  showFooterRows = true,
  coordinates = null,
}: Props) => {
  const tooltipRef = useRef<HTMLDivElement | null>(null);
  const { width: tooltipWidth, height: tooltipHeight } = useDimensions(
    tooltipRef,
    info,
  );
  const isMdUp = useIsMdUp();
  const tooltipMaxWidth = isMdUp ? 280 : 220;
  const theme = THEME[uiStyle];
  const iconColour =
    titleIconColour ??
    (TitleIcon && titleSwatchColour
      ? getLabelColour(titleSwatchColour)
      : undefined);

  const { xOffset, yOffset } = getTooltipOffset({
    info,
    viewportWidth,
    viewportHeight,
    tooltipWidth,
    tooltipHeight,
    tooltipMaxWidth,
  });

  const { properties } = info.object ?? { properties: null };
  const objProp = (properties ?? info.object ?? {}) as Record<string, unknown>;

  const coordinateLabel =
    assetCoordinateLabel(info) ??
    (coordinates &&
    Number.isFinite(coordinates.lat) &&
    Number.isFinite(coordinates.lng)
      ? {
          lat: formatTooltipCoordinate(coordinates.lat),
          lng: formatTooltipCoordinate(coordinates.lng),
        }
      : null);

  const rows = valueKeys.map((key) => {
    const alias = keyAliases[key] || (isTooltipAreaKey(key) ? "Area" : key);
    return {
      key,
      alias,
      value: displayValue(key, objProp[key], formatValues),
    };
  });

  let titleKey = "";
  let titleRankSeen = Number.POSITIVE_INFINITY;
  for (const row of rows) {
    if (!row.value || footerKeys.includes(row.key)) continue;
    const rank = titleRank(row.key, row.alias);
    if (rank >= 0 && rank < titleRankSeen) {
      titleKey = row.key;
      titleRankSeen = rank;
    }
  }
  const inferredTitle = rows.find((row) => row.key === titleKey)?.value ?? "";
  const title = titleProp || inferredTitle;
  const consumedTitleKey = titleProp ? "" : titleKey;

  const chips: { key: string; kind: "pathway" | "horizon"; label: string }[] =
    [];
  const metrics: {
    key: string;
    label: string;
    value: string;
    unit: string;
    size: MetricSize;
    swatch: string | null;
  }[] = [];
  const footerAll: { key: string; alias: string; value: string }[] = [];

  for (const row of rows) {
    if (!row.value || row.key === consumedTitleKey) continue;
    if (
      coordinateLabel &&
      (row.key === "longitude" || row.key === "latitude")
    ) {
      continue;
    }
    const kind = rowChips ? chipKind(row.key, row.alias) : null;
    if (kind) {
      chips.push({ key: row.key, kind, label: row.value });
      continue;
    }
    if (
      footerKeys.includes(row.key) ||
      isFooterKey(row.key, row.alias) ||
      !formatValues[row.key]
    ) {
      footerAll.push(row);
      continue;
    }
    const parts = splitValueUnit(row.value);
    const size = isBaseline(row.key, row.alias) ? "secondary" : "primary";
    metrics.push({
      key: row.key,
      label: row.alias,
      value: parts.value,
      unit: parts.unit,
      size,
      swatch:
        size === "primary"
          ? swatchColours[row.key] ||
            scoreSwatchColour(row.key, objProp[row.key])
          : null,
    });
  }

  const footer = showFooterRows ? footerAll : [];
  const metricRows =
    metrics.length > 0 && metrics.every((metric) => metric.size === "secondary")
      ? metrics.map((metric) => ({ ...metric, size: "primary" as const }))
      : metrics;

  if (
    showContextChips &&
    !chips.some((chip) => chip.kind === "pathway") &&
    pathway
  ) {
    chips.push({
      key: "pathway",
      kind: "pathway",
      label: pathwayLabels[pathway] ?? pathway,
    });
  }
  if (
    showContextChips &&
    !chips.some((chip) => chip.kind === "horizon") &&
    horizon != null
  ) {
    chips.push({
      key: "horizon",
      kind: "horizon",
      label: String(horizon),
    });
  }
  chips.sort(
    (a, b) => (a.kind === "pathway" ? 0 : 1) - (b.kind === "pathway" ? 0 : 1),
  );

  // Colour marker (and optional hazard icon) shown before the title, or before
  // the supertitle when `titleSwatchPlacement` is "supertitle".
  const swatchOnSupertitle =
    titleSwatchPlacement === "supertitle" && Boolean(supertitle);
  const swatchNode = titleSwatchColour ? (
    <span
      // Same size with or without an icon (risk-score swatches have none).
      className={`flex shrink-0 items-center justify-center ${
        supertitle && !swatchOnSupertitle
          ? "size-5 rounded-[5px]"
          : "size-6 rounded-[6px]"
      } ${uiStyle === "dark" ? "border border-white/30" : ""}`}
      style={{ backgroundColor: titleSwatchColour, color: iconColour }}
      aria-hidden="true"
    >
      {TitleIcon ? (
        <TitleIcon
          size={supertitle && !swatchOnSupertitle ? 12 : 14}
          color={iconColour}
        />
      ) : null}
    </span>
  ) : null;

  const showHeader = Boolean(supertitle) || Boolean(title) || chips.length > 0;

  // Nothing would be drawn (e.g. only unformatted fields while footer rows are
  // off): no empty box.
  if (
    !showHeader &&
    metricRows.length === 0 &&
    footer.length === 0 &&
    !coordinateLabel
  ) {
    return null;
  }

  return (
    <div
      ref={tooltipRef}
      className={`map__tooltip pointer-events-none absolute overflow-hidden rounded-md border backdrop-blur-[12px] ${theme.shell}`}
      style={{
        top: `${yOffset + TOOLTIP_Y_OFFSET}px`,
        left: `${xOffset + TOOLTIP_X_OFFSET}px`,
        maxWidth: `${tooltipMaxWidth}px`,
        minWidth: isMdUp ? 220 : 172,
        opacity: tooltipWidth > 0 && tooltipHeight > 0 ? 1 : 0,
        zIndex: Z_INDEX.tooltip,
      }}
    >
      <div className="px-4 py-3.5 font-['Noto_Sans',sans-serif]">
        <div className="flex flex-col gap-3.5">
          {showHeader && (
            <header className="flex flex-col">
              {supertitle ? (
                <div
                  className={`flex min-w-0 items-center gap-2 ${
                    title || chips.length > 0 ? "pb-1.5" : ""
                  }`}
                >
                  {swatchOnSupertitle ? swatchNode : null}
                  <p
                    className={`min-w-0 text-[14px] font-semibold leading-tight tracking-[-0.01em] break-words ${theme.title}`}
                  >
                    {supertitle}
                  </p>
                </div>
              ) : null}
              {title || chips.length > 0 ? (
                <div className="flex min-w-0 flex-col gap-2.5">
                  {title ? (
                    <div
                      className={`flex min-w-0 items-center ${supertitle ? "gap-2" : "gap-2.5"}`}
                    >
                      {swatchOnSupertitle ? null : swatchNode}
                      <h3
                        className={`min-w-0 leading-tight tracking-[-0.01em] break-words ${theme.title} ${
                          supertitle
                            ? "text-[13px] font-medium"
                            : "text-[14px] font-semibold"
                        }`}
                      >
                        {title}
                      </h3>
                    </div>
                  ) : null}
                  {chips.length > 0 && (
                    <div className="flex flex-wrap gap-1.5">
                      {chips.map((chip) => (
                        <Chip
                          key={chip.key}
                          label={chip.label}
                          className={theme.chip}
                        />
                      ))}
                    </div>
                  )}
                </div>
              ) : null}
            </header>
          )}

          {metricRows.length > 0 && (
            <section
              className={`flex flex-col gap-3.5 ${showHeader ? `border-t pt-3 ${theme.rule}` : ""}`}
            >
              {metricRows.map((metric) => {
                const size = METRIC_SIZE[metric.size];
                return (
                  <div key={metric.key} className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      {metric.swatch ? (
                        <span
                          className={`size-2.5 shrink-0 rounded-[3px] ${
                            uiStyle === "dark" ? "border border-white/30" : ""
                          }`}
                          style={{ backgroundColor: metric.swatch }}
                          aria-hidden="true"
                        />
                      ) : null}
                      <p
                        className={`text-[9px] font-bold uppercase tracking-[0.08em] ${theme[size.labelTone]}`}
                      >
                        {metric.label}
                      </p>
                    </div>
                    <div className="mt-1.5 flex items-baseline gap-1.5">
                      <span
                        className={`${size.value} ${theme[size.valueTone]}`}
                      >
                        {metric.value}
                      </span>
                      {metric.unit ? (
                        <span
                          className={`${size.unit} ${theme[size.labelTone]}`}
                        >
                          {metric.unit}
                        </span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </section>
          )}

          {(footer.length > 0 || coordinateLabel) && (
            <footer
              className={`flex flex-col gap-1.5 text-[11px] font-medium ${theme.muted} ${
                showHeader || metricRows.length > 0
                  ? `border-t pt-3 ${theme.rule}`
                  : ""
              }`}
            >
              {footer.length > 0 && footerLayout === "table" && (
                <dl className="flex flex-col gap-2.5">
                  {footer.map((part) => (
                    <div
                      key={part.key}
                      className="flex items-baseline justify-between gap-4"
                    >
                      <dt
                        className={`max-w-[50%] shrink-0 break-words text-[10px] font-bold uppercase tracking-[0.08em] ${theme.muted}`}
                      >
                        {part.alias}
                      </dt>
                      <dd
                        className={`m-0 min-w-0 flex-1 text-right text-[13px] font-semibold tabular-nums [overflow-wrap:anywhere] ${theme.value}`}
                      >
                        {part.value}
                      </dd>
                    </div>
                  ))}
                </dl>
              )}
              {footer.length > 0 && footerLayout !== "table" && (
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  {footer.map((part, index) => (
                    <span key={part.key} className="contents">
                      {index > 0 && (
                        <span className="opacity-40" aria-hidden="true">
                          ·
                        </span>
                      )}
                      <FooterPart
                        rowKey={part.key}
                        alias={part.alias}
                        value={part.value}
                        theme={theme}
                      />
                    </span>
                  ))}
                </div>
              )}
              {coordinateLabel && (
                <p className={`tabular-nums tracking-[0.01em] ${theme.value}`}>
                  <span className={theme.muted}>Lat</span> {coordinateLabel.lat}
                  <span className={`mx-1.5 opacity-40 ${theme.muted}`}>·</span>
                  <span className={theme.muted}>Lon</span> {coordinateLabel.lng}
                </p>
              )}
            </footer>
          )}
        </div>
      </div>
    </div>
  );
};

export default MapTooltip;
