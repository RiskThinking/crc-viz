import { useEffect, useState } from "react";
import { THEME_COLORS, Z_INDEX } from "./theme";

/**
 * `active`, but only true once it has been on for `showDelay` ms and then held
 * for at least `minShow` ms. Cached pans and fast loads never flash the bar.
 */
export function useDelayedFlag(active: boolean, showDelay = 150, minShow = 400) {
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (active && !shown) {
      const t = setTimeout(() => setShown(true), showDelay);
      return () => clearTimeout(t);
    }
    if (!active && shown) {
      const t = setTimeout(() => setShown(false), minShow);
      return () => clearTimeout(t);
    }
  }, [active, shown, showDelay, minShow]);
  return shown;
}

const KEYFRAMES = `
@keyframes crc-map-loading-slide {
  0% { transform: translateX(-100%); }
  100% { transform: translateX(350%); }
}
@media (prefers-reduced-motion: reduce) {
  .crc-map-loading-bar > span { animation: none !important; width: 100% !important; opacity: .6; }
}`;

/**
 * Indeterminate progress bar along the top edge of the map. Does not cover the
 * map or take pointer events. Tile loading reports no real progress, so the bar
 * only says "busy". `label` is its accessible name, not shown.
 */
export function MapLoadingBar({
  loading,
  uiStyle = "light",
  label = "Loading data…",
}: {
  loading: boolean;
  uiStyle?: "light" | "dark";
  label?: string;
}) {
  const visible = useDelayedFlag(loading);
  if (!visible) return null;
  const dark = uiStyle === "dark";
  return (
    <div
      role="progressbar"
      aria-busy="true"
      aria-label={label}
      style={{
        position: "absolute",
        top: 0,
        left: 0,
        right: 0,
        zIndex: Z_INDEX.mapOverlay,
        pointerEvents: "none",
      }}
    >
      <style>{KEYFRAMES}</style>
      <div
        className="crc-map-loading-bar"
        style={{
          height: 3,
          overflow: "hidden",
          background: dark ? "rgba(255,255,255,.15)" : "rgba(0,0,0,.08)",
        }}
      >
        <span
          style={{
            display: "block",
            height: "100%",
            width: "30%",
            background: dark ? THEME_COLORS.white : "#2563eb",
            animation: "crc-map-loading-slide 1.2s ease-in-out infinite",
          }}
        />
      </div>
    </div>
  );
}
