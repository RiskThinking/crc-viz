import { lab } from "d3-color";
import type { Map as MapLibreMap } from "maplibre-gl";

/** Image ids for cluster pins are `pin|<colour>`, drawn on demand (see `addPinImageHandler`). */
export const PIN_PREFIX = "pin|";
const PIN_W = 71;
const PIN_H = 64;
/** Vertical centre of the count in the 142x127 artwork (the head is centred near y=49); the baseline sits 0.36 em below it, half a digit's height. */
const LABEL_Y = 49;

/** Location-pin outline from Visual Eyes' icon cluster layer, 142x127 viewBox. */
const PIN_PATH =
  "M125.415 48.6827C125.415 21.7984 101.049 0.00991821 70.9911 0.00991821C41.3575 0.00991821 17.2974 21.209 16.6295 47.5714C16.6096 47.5635 16.5852 47.5635 16.5674 47.5635C16.5541 47.8016 16.5962 48.0417 16.5896 48.2818C16.5874 48.4148 16.5674 48.5497 16.5674 48.6827C16.5674 49.1669 16.634 49.6332 16.6495 50.1114C17.2619 81.7384 57.2327 115.112 70.9911 126.99C109.631 98.9727 120.88 72.9833 124.13 59.1264C124.248 58.6403 124.352 58.1561 124.452 57.6699C124.765 56.1777 124.982 54.8402 125.133 53.6932C125.133 53.6793 125.137 53.6654 125.137 53.6515C125.544 50.4488 125.415 48.6827 125.415 48.6827Z";

/** White on dark pins, black on light ones (same lightness cut-off as Visual Eyes). */
export const pinLabelColour = (fill: string): string =>
  lab(fill).l < 60 ? "#fff" : "#000";

/**
 * Ported from Visual Eyes' icon cluster layer: pin height grows with the count
 * in tiers (`getClusterIconSize`), and the label font shrinks per tier
 * (`getClusterFontSize`, in units of the 142 px wide pin artwork).
 */
const PIN_SIZE_SCALE = 25; // Visual Eyes' sizeScale for company maps (px per size unit)
const tierSize = (v: number) =>
  v < 10
    ? v / 40 + 1
    : v < 100
      ? v / 400 + 1.25
      : v < 1000
        ? v / 2000 + 1.5
        : v < 10000
          ? v / 20000 + 2
          : v / 200000 + 2.5;
const tierFont = (v: number) =>
  v < 10 ? 70 : v < 100 ? 56 : v < 1000 ? 46 : v < 10000 ? 36 : 30;

/** Counts at which a tier starts and ends; sizes interpolate linearly between. */
const PIN_COUNT_STOPS = [
  1, 9.999, 10, 99.999, 100, 999.999, 1000, 9999.999, 10000, 1e6,
];

/** Per-count stops for MapLibre `interpolate` of the icon scale. */
export const pinStops = PIN_COUNT_STOPS.map((count) => ({
  count,
  iconSize: (PIN_SIZE_SCALE * tierSize(count)) / PIN_H,
}));

/** "12" -> 12, "1.2k" -> 1200: the numeric size of a pin label, for its font tier. */
const labelValue = (label: string) =>
  /k$/i.test(label) ? parseFloat(label) * 1000 : parseFloat(label) || 1;

let pinCanvas: HTMLCanvasElement | null = null;
let pinCtx: CanvasRenderingContext2D | null = null;
let pinPath: Path2D | null = null;

/**
 * The pin and its count are one image, as in Visual Eyes, so an overlapping
 * pin hides the label of the one beneath it.
 *
 * Drawn synchronously on a canvas: MapLibre warns "could not be loaded" for any
 * image that is still missing when the `styleimagemissing` handler returns, so
 * the image has to be added before then.
 */
function drawPin(colour: string, label: string): ImageData | null {
  if (!pinCanvas) {
    pinCanvas = document.createElement("canvas");
    pinCanvas.width = PIN_W * 2;
    pinCanvas.height = PIN_H * 2;
    pinCtx = pinCanvas.getContext("2d");
  }
  const ctx = pinCtx;
  if (!ctx) return null;
  if (!pinPath) pinPath = new Path2D(PIN_PATH);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, pinCanvas.width, pinCanvas.height);
  // The artwork is 142x127: centre it vertically in the 142x128 image.
  ctx.translate(0, (pinCanvas.height - 127) / 2);
  ctx.fillStyle = colour;
  ctx.fill(pinPath);
  ctx.strokeStyle = "#fff";
  ctx.lineWidth = 3;
  ctx.stroke(pinPath);
  const size = tierFont(labelValue(label));
  ctx.font = `500 ${size}px 'Noto Sans', sans-serif`;
  ctx.textAlign = "center";
  ctx.fillStyle = pinLabelColour(colour);
  ctx.fillText(label, pinCanvas.width / 2, LABEL_Y + 0.36 * size);
  return ctx.getImageData(0, 0, pinCanvas.width, pinCanvas.height);
}

/** Draw and add one pin image (`pin|<colour>|<label>`) unless the map already has it. */
export function ensurePinImage(map: MapLibreMap, id: string): void {
  if (!id.startsWith(PIN_PREFIX) || map.hasImage(id)) return;
  const [colour, ...rest] = id.slice(PIN_PREFIX.length).split("|");
  const data = drawPin(colour, rest.join("|"));
  if (data) map.addImage(id, data, { pixelRatio: 2 });
}

/**
 * Draw pin images when a style asks for one it lacks. Uses MapLibre's missing
 * image resolver, which runs before the tile is built: an image added from a
 * `styleimagemissing` handler is too late and always logs a "could not be
 * loaded" warning. It also covers a base map switch, which clears every image.
 * `colours` are drawn up front. Returns the unsubscribe function.
 *
 * Note: a map has one resolver, so this replaces any set elsewhere.
 */
export function addPinImageHandler(
  map: MapLibreMap,
  colours: readonly string[] = [],
): () => void {
  map.setMissingStyleImageResolver((id) => ensurePinImage(map, id));
  for (const c of colours) ensurePinImage(map, `${PIN_PREFIX}${c}`);
  return () => {
    map.setMissingStyleImageResolver(null);
  };
}
