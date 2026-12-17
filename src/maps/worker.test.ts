import { beforeEach, describe, expect, it, vi } from "vitest";

const setWorkerUrl = vi.fn();
vi.mock("maplibre-gl", () => ({ setWorkerUrl }));

describe("setMapWorkerUrl", () => {
  beforeEach(() => setWorkerUrl.mockClear());

  it("hands the URL to MapLibre", async () => {
    const { setMapWorkerUrl } = await import("./worker");
    setMapWorkerUrl("/maplibre-gl-worker.mjs");
    expect(setWorkerUrl).toHaveBeenCalledExactlyOnceWith("/maplibre-gl-worker.mjs");
  });

  it("is exported from the maps entry point", async () => {
    const maps = await import("./index");
    expect(typeof maps.setMapWorkerUrl).toBe("function");
  });
});
