import {
  Listbox,
  ListboxButton,
  ListboxOption,
  ListboxOptions,
  Popover,
  PopoverButton,
  PopoverPanel,
} from "@headlessui/react";
import { getMapLayerTypeMeta } from "./layer-types";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import {
  MdArrowBack,
  MdArrowForwardIos,
  MdCheck,
  MdHexagon,
  MdKeyboardArrowDown,
  MdKeyboardArrowUp,
  MdLens,
  MdSquare,
  MdTimeline,
  MdTune,
  MdVisibility,
  MdVisibilityOff,
} from "react-icons/md";
import type { BaseMapStyle, BaseMapUiStyle } from "../shared/base-map";
import {
  mapOverlayPanelClass,
  type MapOverlayPlacement,
} from "../shared/overlay";
import { COLOUR_SCHEMES } from "./color-schemes";
import { displayUnit, humanise } from "./crc-defaults";
import {
  fillModeOf,
  layerName,
  numericFields,
  rampFields,
  strokeModeOf,
  toHex,
  type FillMode,
  type LayerEdit,
  type LayerEdits,
  type StrokeMode,
} from "./layer-edits";
import type { MapLayer, MapLayerKind } from "./types";

export type ConfigBaseMap = "default" | "light" | "dark";

const preview = (name: string) =>
  new URL(`./assets/carto-${name}.webp`, import.meta.url).href;

const BASE_MAP_OPTIONS: {
  value: ConfigBaseMap;
  label: string;
  preview: string;
}[] = [
  { value: "default", label: "Default", preview: preview("default") },
  { value: "light", label: "Light", preview: preview("light") },
  { value: "dark", label: "Dark", preview: preview("dark") },
];

const KIND_META: Record<MapLayerKind, { label: string; Icon: typeof MdLens }> =
  {
    point: { label: "Point", Icon: MdLens },
    line: { label: "Line", Icon: MdTimeline },
    polygon: { label: "Polygon", Icon: MdSquare },
    h3: { label: "Hexagon", Icon: MdHexagon },
  };

type ConfigControlProps = {
  uiStyle: BaseMapUiStyle;
  baseMap: BaseMapStyle;
  onBaseMapChange: (style: ConfigBaseMap) => void;
  /** Layers with the current edits applied. */
  layers: MapLayer[];
  edits: LayerEdits;
  onLayerEdit: (layerId: string, patch: LayerEdit) => void;
  /** Whether the base map is drawn at all. */
  basemapVisible: boolean;
  onBasemapVisibilityChange: () => void;
  onLayerVisibilityChange: (layerId: string) => void;
  /**
   * `overlay` (default) floats the button over the upper corner of the nearest
   * positioned ancestor; `inline` leaves it in the normal flow.
   */
  layout?: "overlay" | "inline";
  /** Which side the button and its panel align to. Default right. */
  align?: "left" | "right";
  className?: string;
};

/** Eye toggle: show or hide a base map / data layer. */
function EyeToggle({
  visible,
  label,
  onClick,
  uiStyle,
}: {
  visible: boolean;
  label: string;
  onClick: () => void;
  uiStyle: BaseMapUiStyle;
}) {
  const Icon = visible ? MdVisibility : MdVisibilityOff;
  return (
    <button
      type="button"
      aria-label={`${visible ? "Hide" : "Show"} ${label}`}
      title={`${visible ? "Hide" : "Show"} ${label}`}
      aria-pressed={visible}
      onClick={onClick}
      className={`shrink-0 cursor-pointer rounded p-1 transition-colors ${
        visible ? "" : "opacity-50"
      } ${uiStyle === "dark" ? "hover:bg-white/10" : "hover:bg-black/5"}`}
    >
      <Icon size={16} aria-hidden />
    </button>
  );
}

const panelClass = (uiStyle: BaseMapUiStyle, placement?: MapOverlayPlacement) =>
  `${mapOverlayPanelClass(uiStyle, { placement })} ${
    uiStyle === "dark" ? "border-white text-white" : "border-black text-black"
  }`;

const baseMapTileClass = (isSelected: boolean, uiStyle: BaseMapUiStyle) =>
  uiStyle === "dark"
    ? isSelected
      ? "bg-indicators-active-3 text-white ring-2 ring-indicators-active-dark hover:bg-indicator-active-4 hover:text-white"
      : "text-white hover:bg-indicator-active-4 hover:text-white"
    : isSelected
      ? "bg-highlight text-black hover:bg-indicators-active-3 hover:text-white"
      : "text-black hover:bg-indicators-active-3 hover:text-white";

const sectionTitle =
  "text-[10px] font-semibold tracking-[0.04em] uppercase opacity-70";

function textInputClass(uiStyle: BaseMapUiStyle): string {
  return `h-8 w-full rounded border px-2 text-[11px] outline-none ${
    uiStyle === "dark"
      ? "border-white/25 bg-black/25 text-white placeholder:text-white/35"
      : "border-black/15 bg-white/80 text-black placeholder:text-black/35"
  }`;
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  uiStyle,
}: {
  value: T;
  options: readonly (readonly [T, string])[];
  onChange: (next: T) => void;
  uiStyle: BaseMapUiStyle;
}) {
  return (
    <div className="flex gap-1">
      {options.map(([mode, label]) => (
        <button
          key={mode}
          type="button"
          aria-pressed={value === mode}
          onClick={() => onChange(mode)}
          className={`flex-1 rounded border px-2 py-1.5 text-[10px] font-semibold tracking-[0.02em] transition-colors ${
            value === mode
              ? uiStyle === "dark"
                ? "border-indicators-active-dark bg-indicators-active-dark/20 text-white"
                : "border-indicators-active-3 bg-indicators-active-3/15"
              : uiStyle === "dark"
                ? "border-white/20 hover:bg-white/10"
                : "border-black/15 hover:bg-black/5"
          }`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

function ColourRow({
  label = "Colour",
  value,
  onChange,
  muted,
}: {
  label?: string;
  value: string | undefined;
  onChange: (hex: string) => void;
  muted: string;
}) {
  return (
    <label className="flex items-center justify-between gap-2 text-[11px]">
      <span className={muted}>{label}</span>
      <input
        type="color"
        value={toHex(value)}
        onChange={(e) => onChange(e.target.value)}
        className="h-7 w-10 cursor-pointer rounded border-0 bg-transparent p-0"
      />
    </label>
  );
}

function FieldSelect({
  label,
  value,
  options,
  onChange,
  uiStyle,
  muted,
}: {
  label: string;
  value: string | null;
  options: string[];
  onChange: (next: string) => void;
  uiStyle: BaseMapUiStyle;
  muted: string;
}) {
  const display = value ?? "";
  return (
    <div className="flex flex-col gap-1">
      <span className={`text-[10px] ${muted}`}>{label}</span>
      <Listbox value={value ?? undefined} onChange={onChange}>
        <ListboxButton className="relative w-full outline-none">
          {({ open }) => (
            <div
              className={`relative flex h-8 w-full items-center overflow-hidden rounded border px-2 text-left text-[11px] font-medium ${
                uiStyle === "dark"
                  ? "border-white/25 bg-black/25"
                  : "border-black/15 bg-white/80"
              } ${
                open
                  ? uiStyle === "dark"
                    ? "border-indicators-active-dark"
                    : "border-indicators-active-3"
                  : ""
              }`}
            >
              <span className="min-w-0 flex-1 truncate pr-5">{display}</span>
              <MdArrowForwardIos
                size={12}
                className={`pointer-events-none absolute top-1/2 right-1.5 -translate-y-1/2 transition-transform ${
                  open ? "-rotate-90" : "rotate-90 opacity-70"
                }`}
              />
            </div>
          )}
        </ListboxButton>
        <ListboxOptions
          anchor={{ to: "bottom end", gap: 4, padding: 8 }}
          className="z-tooltip flex w-(--button-width) flex-col overflow-y-auto rounded-md border border-black bg-white p-0 text-black shadow-lg outline-none"
          style={
            {
              "--button-width": "200px",
              "--anchor-max-height": "12rem",
            } as CSSProperties
          }
        >
          {options.map((option) => (
            <ListboxOption
              key={option}
              value={option}
              className="cursor-pointer bg-white text-black data-focus:bg-indicators-active-3 data-focus:text-white data-selected:bg-highlight data-selected:text-black"
            >
              {({ selected }) => (
                <div className="flex min-h-[32px] items-center px-2.5 py-1">
                  {selected ? (
                    <MdCheck size={16} className="mr-1 shrink-0" />
                  ) : null}
                  <span className="truncate text-[11px] font-medium">
                    {option}
                  </span>
                </div>
              )}
            </ListboxOption>
          ))}
        </ListboxOptions>
      </Listbox>
    </div>
  );
}

function SchemeRamps({
  value,
  current,
  onChange,
  muted,
}: {
  value: string | undefined;
  /** The layer's ramp: marks the scheme it equals when none was picked. */
  current?: string | readonly string[];
  onChange: (id: string, colours: readonly string[]) => void;
  muted: string;
}) {
  const listRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    listRef.current
      ?.querySelector<HTMLElement>("[data-selected=true]")
      ?.scrollIntoView({ block: "nearest" });
  }, [value, current]);
  const sameRamp = (colours: readonly string[]) =>
    Array.isArray(current) &&
    current.length === colours.length &&
    colours.every((c, i) => c.toLowerCase() === current[i]?.toLowerCase());
  return (
    <div className="flex flex-col gap-1.5">
      <span className={`text-[10px] ${muted}`}>Colour scheme</span>
      <div
        ref={listRef}
        className="custom-scroll-bar__thin flex max-h-[84px] flex-col gap-1 overflow-y-auto pr-0.5"
      >
        {COLOUR_SCHEMES.map((scheme) => {
          const active = value ? value === scheme.id : sameRamp(scheme.colors);
          return (
            <button
              key={scheme.id}
              type="button"
              data-selected={active ? "true" : "false"}
              title={scheme.label}
              aria-label={scheme.label}
              aria-pressed={active}
              onClick={() => onChange(scheme.id, scheme.colors)}
              className={`flex w-full items-center gap-1.5 py-0.5 text-left transition-opacity ${
                active ? "opacity-100" : "opacity-50 hover:opacity-90"
              }`}
            >
              <span className="flex h-3.5 min-w-0 flex-1 overflow-hidden rounded-sm">
                {scheme.colors.map((c) => (
                  <span
                    key={`${scheme.id}-${c}`}
                    className="h-full min-w-0 flex-1"
                    style={{ backgroundColor: c }}
                  />
                ))}
              </span>
              <span className="flex w-3.5 shrink-0 items-center justify-center">
                {active ? <MdCheck size={14} aria-hidden /> : null}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

/** Number field with separate up/down buttons instead of the native spinner. */
function PixelNumberInput({
  value,
  min,
  max,
  step,
  onChange,
  uiStyle,
}: {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (next: number) => void;
  uiStyle: BaseMapUiStyle;
}) {
  const clamp = (n: number) =>
    Math.min(max, Math.max(min, Number.isFinite(n) ? n : min));
  const bump = (delta: number) =>
    onChange(
      clamp(Number((Math.round((value + delta) / step) * step).toFixed(4))),
    );
  const arrow =
    "flex h-3 w-4 items-center justify-center rounded-sm opacity-70 hover:opacity-100 disabled:opacity-30";
  return (
    <div
      className={`flex h-8 items-stretch overflow-hidden rounded border ${
        uiStyle === "dark"
          ? "border-white/25 bg-black/25"
          : "border-black/15 bg-white/80"
      }`}
    >
      <input
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(clamp(Number.parseFloat(e.target.value)))}
        className="w-12 [appearance:textfield] border-0 bg-transparent px-2 text-right text-[11px] tabular-nums outline-none [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      />
      <div
        className={`flex flex-col justify-center gap-0.5 border-l px-0.5 ${
          uiStyle === "dark" ? "border-white/20" : "border-black/10"
        }`}
      >
        <button
          type="button"
          aria-label="Increase"
          disabled={value >= max}
          onClick={() => bump(step)}
          className={arrow}
        >
          <MdKeyboardArrowUp size={14} aria-hidden />
        </button>
        <button
          type="button"
          aria-label="Decrease"
          disabled={value <= min}
          onClick={() => bump(-step)}
          className={arrow}
        >
          <MdKeyboardArrowDown size={14} aria-hidden />
        </button>
      </div>
    </div>
  );
}

const FILL_OPTIONS = [
  ["none", "None"],
  ["solid", "Solid"],
  ["gradient", "By key"],
] as const;
const STROKE_OPTIONS = [
  ["none", "None"],
  ["solid", "Solid"],
] as const;

function LayerStylePanel({
  layer,
  edit,
  onEdit,
  uiStyle,
  muted,
}: {
  layer: MapLayer;
  edit: LayerEdit | undefined;
  onEdit: (patch: LayerEdit) => void;
  uiStyle: BaseMapUiStyle;
  muted: string;
}) {
  const isLine = layer.kind === "line";
  const isPoint = layer.kind === "point";
  const rampKeys = rampFields(layer);
  const allNumeric = numericFields(layer);
  const colourKeys = rampKeys.length > 0 ? rampKeys : allNumeric;
  const canGradient = colourKeys.length > 0;
  const fillMode = fillModeOf(layer);
  const strokeMode = strokeModeOf(layer);
  const solidColour = isLine ? layer.strokeColor : layer.fillColor;

  const setFillMode = (mode: FillMode) =>
    onEdit({
      fillMode: mode,
      ...(mode === "gradient"
        ? { visKey: edit?.visKey ?? layer.visKey ?? colourKeys[0] }
        : {}),
    });

  const fillOptions = canGradient
    ? isLine
      ? FILL_OPTIONS.filter(([m]) => m !== "none")
      : FILL_OPTIONS
    : FILL_OPTIONS.filter(
        ([m]) => m !== "gradient" && !(isLine && m === "none"),
      );

  const hint =
    layer.kind === "h3"
      ? "Hexagon fill and outline from layer fields"
      : isPoint
        ? "Point style from layer fields"
        : isLine
          ? "Line colour and width from layer fields"
          : "Polygon fill and outline from layer fields";

  return (
    <div className="flex flex-col gap-3">
      <label className="flex flex-col gap-1">
        <span className={sectionTitle}>Layer name</span>
        <input
          type="text"
          value={edit?.name ?? layer.id}
          placeholder={layer.id}
          onChange={(e) => onEdit({ name: e.target.value })}
          className={textInputClass(uiStyle)}
        />
      </label>

      <p className={`m-0 text-[10px] leading-snug ${muted}`}>{hint}</p>

      <div className="flex flex-col gap-1.5">
        <span className={sectionTitle}>{isLine ? "Colour" : "Fill"}</span>
        <Segmented
          value={fillMode}
          options={fillOptions}
          onChange={setFillMode}
          uiStyle={uiStyle}
        />
        {fillMode === "solid" ? (
          <ColourRow
            value={solidColour}
            muted={muted}
            onChange={(hex) =>
              onEdit(
                isLine
                  ? { fillMode: "solid", strokeColor: hex }
                  : { fillMode: "solid", fillColor: hex },
              )
            }
          />
        ) : fillMode === "gradient" ? (
          <>
            <FieldSelect
              label="Field"
              value={layer.visKey ?? null}
              options={colourKeys}
              onChange={(visKey) =>
                // A new field restarts from its own defaults (title, unit,
                // colours), so drop what was set for the previous one.
                onEdit({
                  fillMode: "gradient",
                  visKey,
                  metricLabel: undefined,
                  metricUnit: undefined,
                  schemeId: undefined,
                  colorScheme: undefined,
                })
              }
              uiStyle={uiStyle}
              muted={muted}
            />
            <SchemeRamps
              value={edit?.schemeId}
              current={layer.colorScheme}
              muted={muted}
              onChange={(schemeId, colorScheme) =>
                onEdit({ fillMode: "gradient", schemeId, colorScheme })
              }
            />
            <label className="flex flex-col gap-1">
              <span className={`text-[10px] ${muted}`}>Alias</span>
              <input
                type="text"
                value={edit?.metricLabel ?? layer.title ?? ""}
                placeholder={humanise(layer.visKey ?? "")}
                onChange={(e) =>
                  onEdit({ fillMode: "gradient", metricLabel: e.target.value })
                }
                className={textInputClass(uiStyle)}
              />
            </label>
            <label className="flex flex-col gap-1">
              <span className={`text-[10px] ${muted}`}>Unit</span>
              <input
                type="text"
                value={
                  edit?.metricUnit ??
                  (layer.percent ? "%" : (displayUnit(layer) ?? ""))
                }
                placeholder="Unit"
                onChange={(e) =>
                  onEdit({ fillMode: "gradient", metricUnit: e.target.value })
                }
                className={textInputClass(uiStyle)}
              />
            </label>
          </>
        ) : (
          <p className={`m-0 text-[10px] leading-snug ${muted}`}>
            Transparent fill — stroke only
          </p>
        )}
      </div>

      {isPoint ? (
        <div className="flex flex-col gap-1.5">
          <span className={sectionTitle}>Radius</span>
          <Segmented
            value={typeof layer.radius === "string" ? "key" : "fixed"}
            options={
              allNumeric.length > 0
                ? ([
                    ["fixed", "Fixed"],
                    ["key", "By key"],
                  ] as const)
                : ([["fixed", "Fixed"]] as const)
            }
            onChange={(mode) =>
              onEdit({
                radius:
                  mode === "key"
                    ? (allNumeric[0] as string)
                    : typeof layer.radius === "number"
                      ? layer.radius
                      : 4,
              })
            }
            uiStyle={uiStyle}
          />
          {typeof layer.radius === "string" ? (
            <FieldSelect
              label="Field"
              value={layer.radius}
              options={allNumeric}
              onChange={(radius) => onEdit({ radius })}
              uiStyle={uiStyle}
              muted={muted}
            />
          ) : (
            <label className="flex items-center justify-between gap-2 text-[11px]">
              <span className={muted}>Radius (px)</span>
              <PixelNumberInput
                value={layer.radius ?? 4}
                min={1}
                max={30}
                step={0.5}
                uiStyle={uiStyle}
                onChange={(radius) => onEdit({ radius })}
              />
            </label>
          )}
        </div>
      ) : null}

      {isLine ? (
        <label className="flex items-center justify-between gap-2 text-[11px]">
          <span className={muted}>Width (px)</span>
          <PixelNumberInput
            value={layer.strokeWidth ?? 2}
            min={0.25}
            max={20}
            step={0.25}
            uiStyle={uiStyle}
            onChange={(strokeWidth) => onEdit({ strokeWidth })}
          />
        </label>
      ) : (
        <div className="flex flex-col gap-1.5">
          <span className={sectionTitle}>Stroke</span>
          <Segmented<StrokeMode>
            value={strokeMode}
            options={STROKE_OPTIONS}
            onChange={(strokeMode) => onEdit({ strokeMode })}
            uiStyle={uiStyle}
          />
          {strokeMode === "solid" ? (
            <>
              <ColourRow
                value={layer.strokeColor}
                muted={muted}
                onChange={(strokeColor) =>
                  onEdit({ strokeMode: "solid", strokeColor })
                }
              />
              <label className="flex items-center justify-between gap-2 text-[11px]">
                <span className={muted}>Width (px)</span>
                <PixelNumberInput
                  value={layer.strokeWidth ?? 1}
                  min={0.25}
                  max={20}
                  step={0.25}
                  uiStyle={uiStyle}
                  onChange={(strokeWidth) =>
                    onEdit({ strokeMode: "solid", strokeWidth })
                  }
                />
              </label>
            </>
          ) : (
            <p className={`m-0 text-[10px] leading-snug ${muted}`}>No stroke</p>
          )}
        </div>
      )}
    </div>
  );
}

/** Settings button (upper right by default): base map, layer visibility and per-layer style settings. */
export default function ConfigControl({
  uiStyle,
  baseMap,
  onBaseMapChange,
  layers,
  edits,
  onLayerEdit,
  basemapVisible,
  onBasemapVisibilityChange,
  onLayerVisibilityChange,
  layout = "overlay",
  align = "right",
  className = "",
}: ConfigControlProps) {
  const [openLayerId, setOpenLayerId] = useState<string | null>(null);
  const muted = uiStyle === "dark" ? "text-white/65" : "text-black/55";
  const openLayer = layers.find((l) => l.id === openLayerId) ?? null;

  return (
    <Popover
      className={`${
        layout === "overlay"
          ? `absolute top-[10px] ${align === "left" ? "left-[10px]" : "right-[10px]"} z-map-overlay`
          : "relative"
      } pointer-events-auto font-['Noto_Sans',sans-serif] ${className}`}
    >
      <PopoverButton
        aria-label="Layer settings"
        className={`
          m-0 box-border flex h-[63px] w-[82px] cursor-pointer appearance-none
          flex-col items-center justify-center gap-1 overflow-hidden rounded-md
          border-2 p-1.5 text-left font-inherit
          transition-[border-color] duration-200 ease-out
          ${uiStyle === "dark" ? "data-open:border-indicators-active-dark" : "data-open:border-indicators-active-3"}
          ${panelClass(uiStyle, layout === "overlay" ? "floating" : undefined)}
        `}
      >
        <span className="text-center text-[10px] leading-[1.1] font-semibold tracking-[0.5px] uppercase">
          Settings
        </span>
        <MdTune size={22} aria-hidden className="opacity-90" />
      </PopoverButton>

      <PopoverPanel
        anchor={align === "left" ? "bottom start" : "bottom end"}
        className={`
          z-map-overlay-menu custom-scroll-bar__thin w-[260px]
          max-h-[min(480px,calc(100vh-5rem))] overflow-y-auto
          rounded-md border p-3 transition duration-200 ease-out
          data-closed:-translate-y-1 data-closed:opacity-0
          [--anchor-gap:6px]
          ${panelClass(uiStyle, "floating")}
        `}
      >
        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="m-0 text-[10px] leading-none font-semibold tracking-[0.5px] uppercase">
              Base Map
            </h3>
            <EyeToggle
              visible={basemapVisible}
              label="base map"
              onClick={onBasemapVisibilityChange}
              uiStyle={uiStyle}
            />
          </div>
          <div className="flex gap-1.5">
            {BASE_MAP_OPTIONS.map((option) => {
              const isSelected = option.value === baseMap;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => onBaseMapChange(option.value)}
                  className={`box-border flex min-h-[56px] min-w-0 flex-1 cursor-pointer flex-col items-center justify-start rounded p-1.5 transition-colors duration-150 ease-out ${baseMapTileClass(isSelected, uiStyle)}`}
                >
                  <img
                    src={option.preview}
                    alt=""
                    className="mb-0.5 block h-8 w-full shrink-0 rounded-sm object-cover"
                  />
                  <span className="text-[10px] leading-none font-medium tracking-[0.3px] capitalize">
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-4 border-t border-current/15 pt-3">
          <h3 className="mb-2 text-[10px] leading-none font-semibold tracking-[0.5px] uppercase">
            Layers
          </h3>
          {layers.length > 0 ? (
            <ul className="m-0 flex list-none flex-col gap-1 p-0">
              {layers.map((layer) => {
                const { Icon, label: kindLabel } = layer.type
                  ? getMapLayerTypeMeta(layer.type)
                  : KIND_META[layer.kind];
                const isOpen = openLayerId === layer.id;
                const label = layerName(layer, edits[layer.id]);
                return (
                  <li key={layer.id} className="flex items-center gap-0.5">
                    <EyeToggle
                      visible={layer.visible !== false}
                      label={label}
                      onClick={() => onLayerVisibilityChange(layer.id)}
                      uiStyle={uiStyle}
                    />
                    <button
                      type="button"
                      title={`Configure ${label}`}
                      onClick={() =>
                        setOpenLayerId((prev) =>
                          prev === layer.id ? null : layer.id,
                        )
                      }
                      className={`flex min-w-0 flex-1 items-center gap-2 rounded px-1.5 py-1.5 text-left transition-colors ${
                        isOpen
                          ? uiStyle === "dark"
                            ? "bg-indicators-active-dark/20 outline outline-1 outline-indicators-active-dark"
                            : "bg-indicators-active-3/18"
                          : uiStyle === "dark"
                            ? "hover:bg-white/10"
                            : "hover:bg-black/5"
                      }`}
                    >
                      <span className="min-w-0 flex-1 truncate text-[11px] font-medium tracking-[-0.01em]">
                        {label}
                      </span>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 ${muted}`}
                      >
                        <Icon size={14} aria-hidden className="opacity-90" />
                        <span className="text-[10px] font-semibold tracking-[0.02em]">
                          {kindLabel}
                        </span>
                        <MdArrowForwardIos
                          size={11}
                          className={`opacity-60 transition-transform ${isOpen ? "rotate-90" : ""}`}
                          aria-hidden
                        />
                      </span>
                    </button>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className={`m-0 text-[10px] leading-snug ${muted}`}>
              No layers found.
            </p>
          )}

          {openLayer ? (
            <div className="mt-3 border-t border-current/15 pt-3">
              <div className="mb-2 flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label={`Close ${openLayer.id} style`}
                  onClick={() => setOpenLayerId(null)}
                  className={`rounded p-0.5 ${uiStyle === "dark" ? "hover:bg-white/10" : "hover:bg-black/5"}`}
                >
                  <MdArrowBack size={14} aria-hidden />
                </button>
                <h4 className="m-0 min-w-0 truncate text-[10px] font-semibold tracking-[0.5px] uppercase">
                  {layerName(openLayer, edits[openLayer.id])}
                </h4>
              </div>
              <LayerStylePanel
                layer={openLayer}
                edit={edits[openLayer.id]}
                onEdit={(patch) => onLayerEdit(openLayer.id, patch)}
                uiStyle={uiStyle}
                muted={muted}
              />
            </div>
          ) : null}
        </section>
      </PopoverPanel>
    </Popover>
  );
}
