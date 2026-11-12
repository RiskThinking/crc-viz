/**
 * MapLibre GL JS v6 under Vite: the worker URL must be set once via `?worker&url`.
 * Imported for its side effect by the map component.
 */
import { setWorkerUrl } from "maplibre-gl";
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";

if (typeof document !== "undefined") {
  setWorkerUrl(workerUrl);
}
