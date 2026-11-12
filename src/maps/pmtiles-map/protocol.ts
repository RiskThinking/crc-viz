import { addProtocol, removeProtocol } from "maplibre-gl";
import { useEffect, useState } from "react";
import { Protocol } from "pmtiles";

/**
 * Register the `pmtiles://` protocol with MapLibre while `enabled`. Returns
 * true once it is registered, so the map can wait before requesting tiles.
 */
export function usePmtilesProtocol(enabled: boolean): boolean {
  const [ready, setReady] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const protocol = new Protocol();
    addProtocol("pmtiles", protocol.tile);
    setReady(true);
    return () => {
      removeProtocol("pmtiles");
      setReady(false);
    };
  }, [enabled]);
  return enabled && ready;
}
