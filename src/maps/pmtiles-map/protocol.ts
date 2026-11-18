import { addProtocol, removeProtocol } from "maplibre-gl";
import { useEffect, useState } from "react";
import { Protocol } from "pmtiles";

// The `pmtiles` scheme is global to MapLibre, so it is registered once and
// shared by every map; it is only removed when the last user unmounts.
let refCount = 0;

function acquireProtocol() {
  if (refCount++ === 0) {
    const protocol = new Protocol();
    addProtocol("pmtiles", protocol.tile);
  }
}

function releaseProtocol() {
  if (--refCount === 0) {
    removeProtocol("pmtiles");
  }
}

/**
 * Register the `pmtiles://` protocol with MapLibre while `enabled`. Returns
 * true once it is registered, so the map can wait before requesting tiles.
 * Safe to use from multiple maps at once.
 */
export function usePmtilesProtocol(enabled: boolean): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    acquireProtocol();
    setReady(true);
    return () => {
      releaseProtocol();
      setReady(false);
    };
  }, [enabled]);
  return enabled && ready;
}
