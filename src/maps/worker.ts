import { setWorkerUrl } from "maplibre-gl";

/**
 * Tells MapLibre where its web worker file is. Call it once, before the first
 * map renders. The file is `maplibre-gl/dist/maplibre-gl-worker.mjs`; how to get
 * its URL depends on your bundler (see the README); in Vite it is the `?worker&url` import.
 */
export function setMapWorkerUrl(url: string): void {
  setWorkerUrl(url);
}
