import { useCallback, useState } from "react";
import { getBaseMapUiStyle, type BaseMapStyle } from "../shared/base-map";
import ConfigControl, { type ConfigBaseMap } from "./config-control";
import type { LayerEdit, LayerEdits } from "./layer-edits";
import CRCMapView from "./crc-map";
import type { CRCMapProps, MapLayer } from "./types";

/**
 * Settings state for a `CRCMapView` and its controller. Spread
 * `viewProps` onto the map and drive the setters from your own controls.
 */
export function useCRCMapState(initialUiStyle: "light" | "dark" = "light") {
  const [baseMap, setBaseMap] = useState<BaseMapStyle>(
    initialUiStyle === "dark" ? "dark" : "default",
  );
  const [basemapVisible, setBasemapVisible] = useState(true);
  const [edits, setEdits] = useState<LayerEdits>({});
  const [layers, setLayers] = useState<MapLayer[]>([]);

  const patchEdit = useCallback(
    (id: string, patch: LayerEdit) =>
      setEdits((prev) => ({ ...prev, [id]: { ...prev[id], ...patch } })),
    [],
  );
  const toggleBasemap = useCallback(() => setBasemapVisible((v) => !v), []);
  const toggleLayer = useCallback(
    (id: string) =>
      patchEdit(id, {
        visible: layers.find((l) => l.id === id)?.visible === false,
      }),
    [layers, patchEdit],
  );

  return {
    baseMap,
    setBaseMap,
    basemapVisible,
    toggleBasemap,
    edits,
    patchEdit,
    layers,
    toggleLayer,
    uiStyle: getBaseMapUiStyle(baseMap),
    /** Props to spread onto `CRCMapView`. */
    viewProps: {
      baseMap,
      basemapVisible,
      edits,
      onLayersChange: setLayers,
    },
  };
}

/**
 * CRC map with the stock Settings control: `CRCMapView` plus
 * `ConfigControl`, placed above the map (default) or over its upper corner.
 */
export default function CRCMap({
  controls = true,
  controlsPlacement = "above-right",
  uiStyle = "light",
  height = "100%",
  className,
  ...mapProps
}: CRCMapProps) {
  const state = useCRCMapState(uiStyle);
  const overlay = controlsPlacement.startsWith("overlay");
  const align = controlsPlacement.endsWith("left") ? "left" : "right";

  const control = (
    <ConfigControl
      uiStyle={state.uiStyle}
      baseMap={state.baseMap}
      onBaseMapChange={(style: ConfigBaseMap) => state.setBaseMap(style)}
      layers={state.layers}
      edits={state.edits}
      onLayerEdit={state.patchEdit}
      basemapVisible={state.basemapVisible}
      onBasemapVisibilityChange={state.toggleBasemap}
      onLayerVisibilityChange={state.toggleLayer}
      layout={overlay ? "overlay" : "inline"}
      align={align}
    />
  );

  return (
    <div
      className={className}
      style={{
        display: "flex",
        flexDirection: "column",
        width: "100%",
        height,
      }}
    >
      {controls && !overlay && (
        <div
          style={{
            flex: "none",
            display: "flex",
            justifyContent: align === "left" ? "flex-start" : "flex-end",
            paddingBottom: 8,
          }}
        >
          {control}
        </div>
      )}
      <div style={{ position: "relative", flex: "1 1 0", minHeight: 0 }}>
        <CRCMapView
          {...mapProps}
          uiStyle={uiStyle}
          height="100%"
          {...state.viewProps}
        />
        {controls && overlay && control}
      </div>
    </div>
  );
}
