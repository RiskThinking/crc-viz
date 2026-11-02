import type { Preview } from "@storybook/react";

const preview: Preview = {
  parameters: {
    layout: "centered",
    chromatic: { disableSnapshot: true },
  },
};

export default preview;
