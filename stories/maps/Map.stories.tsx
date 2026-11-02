import type { Meta, StoryObj } from "@storybook/react";

import { MapPlaceholder } from "../../maps";

const meta = {
  title: "maps/Map",
  component: MapPlaceholder,
} satisfies Meta<typeof MapPlaceholder>;

export default meta;

type Story = StoryObj<typeof meta>;

export const Placeholder: Story = {};
