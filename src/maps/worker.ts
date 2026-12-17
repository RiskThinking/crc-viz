import { setWorkerUrl } from "maplibre-gl";

/**
 * Tells MapLibre where its web worker file is. Call it once, before the first
 * map renders. The file is `maplibre-gl/dist/maplibre-gl-worker.mjs`; how to get
 * its URL depends on your bundler (see the README). In a Vite app, import
 * `@climateriskcommons/crc-viz/maps/vite` instead and this is done for you.
 */
export function setMapWorkerUrl(url: string): void {
  setWorkerUrl(url);
}
