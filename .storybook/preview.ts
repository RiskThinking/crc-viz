import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { setMapWorkerUrl } from "../src/maps";
import "maplibre-gl/dist/maplibre-gl.css";
import "./preview.css";
import type { Preview } from "@storybook/react";

setMapWorkerUrl(workerUrl);

const preview: Preview = {
  tags: ["autodocs"],
  parameters: {
    layout: "centered",
    chromatic: { disableSnapshot: true },
    options: {
      storySort: {
        order: ["maps", ["CRC map", ["Map only", "With controls"]]],
      },
    },
  },
};

export default preview;
