/**
 * Vite only. Import once, for its side effect, before the first map renders:
 *
 *   import "@climateriskcommons/crc-viz/maps/vite";
 *
 * It gives MapLibre the URL of its worker, which Vite produces from `?worker&url`.
 * Other bundlers call `setMapWorkerUrl` with their own URL instead.
 */
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { setMapWorkerUrl } from "./worker";

if (typeof document !== "undefined") {
  setMapWorkerUrl(workerUrl);
}
