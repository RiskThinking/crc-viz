import { lab } from "d3-color";
import { THEME_COLORS } from "./theme";

/** Black or white, whichever reads better on `backgroundColour`. */
export const getLabelColour = (backgroundColour: string): string => {
  const lightness = lab(backgroundColour).l;
  return lightness < 60 ? THEME_COLORS.white : THEME_COLORS.black;
};
