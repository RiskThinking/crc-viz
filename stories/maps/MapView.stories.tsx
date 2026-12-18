import type { Meta, StoryObj } from "@storybook/react";
import { useState } from "react";

import {
  CRCMapView,
  useCRCMapState,
  type ConfigBaseMap,
} from "../../src/maps";
import { formatCompact } from "../../src/maps/crc-map/crc-map";
import { FileDropzone } from "./FileDropzone";

const meta = {
  title: "maps/CRC map/Map only",
  component: CRCMapView,
  // Each map renders in its own iframe on the Docs page: inline, the maps share
  // one page (height 100% collapses, and WebGL contexts compete).
  parameters: { layout: "fullscreen", docs: { story: { inline: false, iframeHeight: 500 } } },
} satisfies Meta<typeof CRCMapView>;

export default meta;

type Story = StoryObj<typeof meta>;

const SOURCE =
  "https://r2-public.protomaps.com/protomaps-sample-datasets/cb_2018_us_zcta510_500k.pmtiles";
const LAYERS = [
  {
    id: "zcta",
    visKey: "AWATER10",
    title: "Water area",
    unit: "m²",
    colorScheme: ["#eff6ff", "#bfdbfe", "#60a5fa", "#2563eb", "#1e3a8a"],
  },
];

export const FromUrl: Story = {
  args: {
    source:
      "https://r2-public.protomaps.com/protomaps-sample-datasets/cb_2018_us_zcta510_500k.pmtiles",
    layers: [
      {
        id: "zcta",
        visKey: "AWATER10",
        title: "Water area",
        unit: "m²",
        colorScheme: ["#eff6ff", "#bfdbfe", "#60a5fa", "#2563eb", "#1e3a8a"],
      },
    ],
  },
};

export const PartialLayerOverride: Story = {
  args: {
    ...FromUrl.args,
    layers: [
      {
        id: "zcta",
        visKey: "ALAND10",
        title: "Land area",
        unit: "m²",
        tooltip: {
          titleKey: "ZCTA5CE10",
          valueKeys: ["ALAND10"],
          keyAliases: { ALAND10: "Land area" },
          formatValues: { ALAND10: (v) => `${formatCompact(v)} m²` },
        },
        colorScheme: ["#f5ebe0", "#e0c3a0", "#c19a6b", "#8b5e3c", "#4e2c17"],
      },
    ],
  },
};

/**
 * Opens a .pmtiles archive, a GeoJSON file, or JSON records (points by lat/lon,
 * hexagons by H3 index). Styled for `risk_by_province.pmtiles` (provinces,
 * hex_depth, places): `provinces` has no override, so it is coloured by the
 * depth field found in the archive. Layer ids that are not in the loaded data
 * are ignored, so other files still open with their computed defaults.
 */
export const FromFile: Story = {
  args: {
    source: "",
    layers: [
      { id: "hex_depth", visKey: "depth_m", title: "Depth", unit: "m" },
      { id: "places", visKey: "confidence", title: "Confidence" },
    ],
  },
  render: (args) => {
    const [file, setFile] = useState<File | null>(null);
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <FileDropzone file={file} onFile={setFile} />
        {file && (
          <div style={{ flex: 1, minHeight: 0 }}>
            <CRCMapView {...args} source={file} />
          </div>
        )}
      </div>
    );
  },
};

/** Dark base map and legend, set from props alone. */
export const ControlledBaseMap: Story = {
  args: { source: SOURCE, layers: LAYERS, baseMap: "dark" },
};

export const BaseMapHidden: Story = {
  args: { source: SOURCE, layers: LAYERS, basemapVisible: false },
};

/**
 * Your own controls on top of the bare map. `useCRCMapState` holds the
 * state; `viewProps` wires it to the map, which reports its layers back.
 */
export const CustomControls: Story = {
  args: { source: SOURCE, layers: LAYERS },
  render: (args) => {
    const state = useCRCMapState();
    const button = (active: boolean) => ({
      padding: "4px 10px",
      border: "1px solid #9ca3af",
      borderRadius: 4,
      background: active ? "#2563eb" : "#fff",
      color: active ? "#fff" : "#111",
      cursor: "pointer" as const,
    });
    return (
      <div style={{ display: "flex", flexDirection: "column", height: 520 }}>
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            gap: 8,
            padding: 8,
            fontFamily: "'Noto Sans', sans-serif",
            fontSize: 13,
          }}
        >
          {(["default", "light", "dark"] as ConfigBaseMap[]).map((b) => (
            <button
              key={b}
              type="button"
              style={button(state.baseMap === b)}
              onClick={() => state.setBaseMap(b)}
            >
              {b}
            </button>
          ))}
          <button
            type="button"
            style={button(state.basemapVisible)}
            onClick={state.toggleBasemap}
          >
            base map
          </button>
          {state.layers.map((l) => (
            <button
              key={l.id}
              type="button"
              style={button(l.visible !== false)}
              onClick={() => state.toggleLayer(l.id)}
            >
              {l.id}
            </button>
          ))}
        </div>
        <div style={{ flex: 1, minHeight: 0 }}>
          <CRCMapView {...args} height="100%" {...state.viewProps} />
        </div>
      </div>
    );
  },
};
