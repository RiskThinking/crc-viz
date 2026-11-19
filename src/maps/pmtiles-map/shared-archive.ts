import { PMTiles, Protocol } from "pmtiles";

/**
 * One PMTiles instance per archive URL, shared by the layer discovery code and
 * MapLibre's `pmtiles://` protocol. A PMTiles instance caches its header and
 * directories, so sharing it means each is fetched once instead of once per
 * `new PMTiles(url)`.
 */
export const protocol = new Protocol();

const archives = new Map<string, PMTiles>();

export const stripScheme = (source: string) =>
  source.replace(/^pmtiles:\/\//, "");

export function getArchive(source: string): PMTiles {
  const url = stripScheme(source);
  let archive = archives.get(url);
  if (!archive) {
    archive = new PMTiles(url);
    archives.set(url, archive);
    protocol.add(archive); // the protocol looks archives up by this same url
  }
  return archive;
}

/** Drop a cached archive, e.g. once its blob URL is revoked. */
export function forgetArchive(source: string): void {
  const url = stripScheme(source);
  archives.delete(url);
  protocol.tiles.delete(url);
}
