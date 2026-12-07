import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import {
  type BaseMapOption,
  type BaseMapStyle,
  type BaseMapUiStyle,
  getBaseMapUiStyle,
} from "./base-map";
import { mapOverlayPanelClass } from "./overlay";
import RadioCheckboxGroup, {
  type RadioCheckboxItem,
} from "./small-radio-checkbox-group";

export type MapDataLayer = "assetHazard" | "hexHazard" | "buildings";

type LayerControlProps = {
  dataLayerItems: RadioCheckboxItem<MapDataLayer>[];
  dataLayerVisibility: Record<MapDataLayer, boolean>;
  onDataLayerVisibilityChange: (layer: MapDataLayer) => void;
  /** Prefix for data-layer checkbox `id`s — must be unique per map instance on the page. */
  dataLayerIdPrefix?: string;
  className?: string;
  /** DOM id for the control root (e.g. to exclude it from screenshots). */
  id?: string;
  baseMap: BaseMapStyle;
  onBaseMapChange: (style: BaseMapStyle) => void;
  /** Base map choices with preview thumbnails. */
  baseMapOptions: readonly BaseMapOption[];
};

const layerPanelClass = (uiStyle: BaseMapUiStyle) =>
  `${mapOverlayPanelClass(uiStyle)} ${
    uiStyle === "dark" ? "border-white text-white" : "border-black text-black"
  }`;

const baseMapTileClass = (isSelected: boolean, uiStyle: BaseMapUiStyle) => {
  if (uiStyle === "dark") {
    return isSelected
      ? "bg-indicators-active-3 text-white ring-2 ring-indicators-active-dark hover:bg-indicator-active-4 hover:text-white"
      : "text-white hover:bg-indicator-active-4 hover:text-white";
  }

  return isSelected
    ? "bg-highlight text-black hover:bg-indicators-active-3 hover:text-white"
    : "text-black hover:bg-indicators-active-3 hover:text-white";
};

/** Matches base map option labels — gray when unchecked, theme contrast when checked. */
const dataLayerCheckboxLabelClass = (uiStyle: BaseMapUiStyle) =>
  `min-w-0 whitespace-nowrap cursor-pointer transition-colors duration-150 ease-out text-[10px] font-medium capitalize leading-tight tracking-[0.3px] ${
    uiStyle === "dark"
      ? "text-neutrals-mid-gray data-[checked]:text-white data-[disabled]:text-neutrals-mid-gray/60"
      : "text-neutrals-dark-gray data-[checked]:text-black data-[disabled]:text-neutrals-mid-gray"
  }`;

const LayerControl = ({
  dataLayerItems,
  dataLayerVisibility,
  onDataLayerVisibilityChange,
  dataLayerIdPrefix = "crc-map-layer",
  className = "",
  id,
  baseMap: selectedStyle,
  onBaseMapChange,
  baseMapOptions,
}: LayerControlProps) => {
  const selectedPreview = baseMapOptions.find(
    ({ value }) => value === selectedStyle,
  )?.preview;
  const uiStyle = getBaseMapUiStyle(selectedStyle);

  const handleSelectStyle = (style: BaseMapStyle) => {
    if (style === selectedStyle) return;
    onBaseMapChange(style);
  };

  return (
    <Popover
      id={id}
      className={`absolute top-[10px] left-[10px] z-map-overlay pointer-events-auto font-['Noto_Sans',sans-serif] ${className}`}
    >
      <PopoverButton
        aria-label="Layers"
        className={`
          block w-[82px] h-[63px] p-0 m-0 box-border cursor-pointer overflow-hidden
          rounded-md border-2 text-left font-inherit
          transition-[border-color] duration-200 ease-out appearance-none
          ${uiStyle === "dark" ? "data-[open]:border-indicators-active-dark" : "data-[open]:border-indicators-active-3"}
          ${layerPanelClass(uiStyle)}
        `}
      >
        <span className="flex size-full flex-col items-center justify-center box-border p-1.5">
          <span className="mb-1.5 text-center text-[10px] font-semibold uppercase tracking-[0.5px] leading-[1.1]">
            Layers
          </span>
          {selectedPreview ? (
            <img
              src={selectedPreview}
              alt=""
              className="mb-0 block h-8 w-full shrink-0 rounded-sm object-cover"
            />
          ) : null}
        </span>
      </PopoverButton>

      <PopoverPanel
        anchor="bottom start"
        className={`
          z-map-overlay-menu [--anchor-gap:4px] w-fit max-h-[min(360px,calc(100vh-5rem))] overflow-y-auto custom-scroll-bar__thin
          rounded-md border p-3 shadow-none transition duration-200 ease-out
          data-[closed]:-translate-y-1 data-[closed]:opacity-0
          ${layerPanelClass(uiStyle)}
        `}
      >
        <section>
          <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.5px] leading-none">
            Base Map
          </h3>
          <div className="flex flex-col gap-1.5">
            {baseMapOptions.map((option) => {
              const isSelected = option.value === selectedStyle;
              return (
                <button
                  key={option.value}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectStyle(option.value)}
                  className={`
                    flex w-[70px] min-h-[56px] flex-col items-center justify-start
                    rounded p-1.5 box-border cursor-pointer transition-colors duration-150 ease-out
                    ${baseMapTileClass(isSelected, uiStyle)}
                  `}
                >
                  <img
                    src={option.preview}
                    alt=""
                    className="mb-0.5 block h-8 w-full shrink-0 rounded-sm object-cover"
                  />
                  <span className="text-[10px] font-medium capitalize leading-none tracking-[0.3px]">
                    {option.label}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        <section className="mt-4 border-t border-current/15 pt-3">
          <h3 className="mb-2 text-[10px] font-semibold uppercase tracking-[0.5px] leading-none">
            Data Layers
          </h3>
          <RadioCheckboxGroup
            useRadioMode={false}
            tone={uiStyle}
            idPrefix={dataLayerIdPrefix}
            className="flex-col flex-nowrap items-start gap-x-0 gap-y-2"
            itemClassName="items-start"
            labelClassName={dataLayerCheckboxLabelClass(uiStyle)}
            items={dataLayerItems}
            selected={dataLayerVisibility}
            onChange={onDataLayerVisibilityChange}
          />
        </section>
      </PopoverPanel>
    </Popover>
  );
};

export default LayerControl;
