import "../src/maps/vite";
import "./preview.css";
import type { Preview } from "@storybook/react";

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
