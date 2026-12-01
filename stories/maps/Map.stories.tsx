import type { Meta, StoryObj } from "@storybook/react";

import { useState } from "react";

import { CRCMap } from "../../src/maps";
import { FileDropzone } from "./FileDropzone";

const meta = {
  title: "maps/CRC map/With controls",
  component: CRCMap,
  // Each map renders in its own iframe on the Docs page: inline, the maps share
  // one page (height 100% collapses, and WebGL contexts compete).
  parameters: { layout: "fullscreen", docs: { story: { inline: false, iframeHeight: 500 } } },
  argTypes: {
    controlsPlacement: {
      control: "select",
      options: [
        "above-right",
        "above-left",
        "overlay-top-right",
        "overlay-top-left",
      ],
    },
  },
} satisfies Meta<typeof CRCMap>;

export default meta;

type Story = StoryObj<typeof meta>;

const ARGS = {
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
};

/** Default: the Settings control sits in a bar just above the map. */
export const ControlsAboveMap: Story = {
  args: { ...ARGS, controlsPlacement: "above-right" },
};

/** The Settings control floats over the map's upper corner. */
export const ControlsOnMap: Story = {
  args: { ...ARGS, controlsPlacement: "overlay-top-right" },
};

/**
 * Opens a .pmtiles archive, a GeoJSON file, or JSON records (points by lat/lon,
 * hexagons by H3 index) with the Settings control, to change the visKey,
 * colours and so on. Layers and their styling are computed from the file.
 */
export const FromFile: Story = {
  args: { source: "", controlsPlacement: "overlay-top-right" },
  render: (args) => {
    const [file, setFile] = useState<File | null>(null);
    return (
      <div style={{ display: "flex", flexDirection: "column", height: "100%" }}>
        <FileDropzone file={file} onFile={setFile} />
        {file && (
          <div style={{ flex: 1, minHeight: 0 }}>
            <CRCMap {...args} source={file} />
          </div>
        )}
      </div>
    );
  },
};
