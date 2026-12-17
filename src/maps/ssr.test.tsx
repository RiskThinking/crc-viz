import { renderToString } from "react-dom/server";
import { expect, test } from "vitest";
import { CRCMap, CRCMapView } from "./index";

const geo = { type: "FeatureCollection" as const, features: [] };

test("importing the map and rendering it to a string needs no DOM", () => {
  expect(typeof window).toBe("undefined");
  expect(() => renderToString(<CRCMap source={geo} />)).not.toThrow();
  expect(() => renderToString(<CRCMapView source={geo} />)).not.toThrow();
});
