# Changelog

All notable changes to `@climateriskcommons/crc-viz` are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). While the version is below 1.0, a minor version can add features and change behaviour; a patch version only fixes bugs.

Releases before 0.5.0 are listed on the [GitHub Releases](https://github.com/RiskThinking/crc-viz/releases) page.

## [Unreleased]

## [1.0.0-alpha.5] - 2026-12-18

### Added

- `HAZARD_COLOURS` (the map's five seven-colour hazard ramps: `default`, `wind`, `frostFreezeThaw`, `cyclone`, `heatFire`) and the `HazardColourName` type are exported from `/charts` and `/maps`, next to `CLIMATE_RISK_COLOURS` and `IMPACT_CLIMATE_RISK_COLOURS`, so apps can match the map's colours. All three now have one definition, shared by both entries. The README has a "Colours" section.

### Fixed

- Closing a speedometer panel by tapping or clicking works. The open panel covers the name, so the second tap landed on the panel, which did nothing; the panel now handles it like the name does, and links inside it still work. A mouse click on a name whose panel hover had opened now pins the panel open instead of closing it, and a second click closes it. Enter on the name is unchanged.

### Bundle size

Sizes of the library build (`dist`, before a consuming app minifies it), against 0.6.0.

| File | 0.6.0 | 1.0.0-alpha.5 |
|---|---|---|
| `maps.js` | 284 KB (139 KB gzipped) | 141 KB (47 KB gzipped) |
| `charts.js` | 103 KB (29 KB gzipped) | 88 KB (27 KB gzipped) |
| shared chunk (colour schemes, tooltip theme and the exported colour ramps), loaded by both | 3 KB (1 KB gzipped) | 4 KB (1.4 KB gzipped) |

The library is now built with Vite 8, whose bundler (Rolldown) writes smaller output than Vite 6 did: from 166 KB to 141 KB for `maps.js` and from 109 KB to 88 KB for `charts.js` in alpha.4, with the same source. `charts.js` is smaller than the 105 KB listed under 1.0.0-alpha.0 for that reason, even with the text alternatives and the speedometer's keyboard access added since.

### Changed

- Dependencies are updated to their latest versions: `maplibre-gl` 6.22, `react-chartjs-2` 6 (still for Chart.js 4; it is ES-module only, as this package already is), `chart.js` 4.6.3, `pbf`, `d3-color`, `d3-scale` and `react-tooltip`. The peer ranges for React are unchanged.

### Internal

- Development tools are updated: Vite 8 (the library build config uses its `oxc` and `rolldownOptions` settings), TypeScript 7, Vitest 5.1.2, Storybook 11 (the Docs addon replaces `addon-essentials`) and Tailwind 4.3.5, React 19.3 for development and tests, and the `@types/mapbox__vector-tile` stub is removed because `@mapbox/vector-tile` ships its own types. The package check passes on React 18 and 19 with them.
- `npm run knip` (run in CI) fails on unused files, exports and dependencies. It found and removed two unused source files and 35 exports that nothing used (the public API is unchanged).
- `@testing-library/user-event`, which no test used, is removed, and `@types/geojson`, which the map's types import, is declared instead of arriving through MapLibre.
- `npm run typecheck` also checks `vite.lib.config.ts` (new `tsconfig.node.json`, with `@types/node`), which the editor reported as full of errors because it was in no TypeScript project.

## [1.0.0-alpha.4] - 2026-12-18

### Breaking changes

These two changes replace the worker setup of alpha.2 and alpha.3.

- The `@climateriskcommons/crc-viz/maps/vite` helper entry is removed. In a Vite app, import the worker URL in your own code and pass it to `setMapWorkerUrl`: `import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";` then `setMapWorkerUrl(workerUrl);`. Other bundlers are unchanged (see the README).
- The map no longer imports `maplibre-gl/dist/maplibre-gl.css`. Add `@import "maplibre-gl/dist/maplibre-gl.css";` to your stylesheet, next to the tokens.

### Fixed

- The map loads in Vite's dev server and in a server render with no extra configuration. The package no longer publishes a file that imports a stylesheet or Vite's `?worker&url`, which the dev server could not load when it left the package external: the optimizer failed on the worker import (`[UNLOADABLE_DEPENDENCY]`) and Node failed on `maplibre-gl.css` or on running MapLibre's worker (`self is not defined`).

### Bundle size

Sizes of the library build (`dist`, before a consuming app minifies it), against 0.6.0. The changes in this version do not change them: `maps.js` is the same size as in alpha.3, and the `maps-vite.js` entry that alpha.3 added is gone.

| File | 0.6.0 | 1.0.0-alpha.4 |
|---|---|---|
| `maps.js` | 284 KB (139 KB gzipped) | 166 KB (51 KB gzipped) |
| `charts.js` | 103 KB (29 KB gzipped) | 109 KB (31 KB gzipped) |

`charts.js` is 4 KB larger than the 105 KB listed under 1.0.0-alpha.0, because of the text alternatives, the speedometer's keyboard access and its fixes.

### Internal

- The package check starts Vite's dev server on the packed package (the client dependency optimizer, and a server render with the package left external) and checks that MapLibre's stylesheet is in the built CSS. `CRC_VIZ_OVERRIDES` pins transitive dependencies in its throwaway apps.

## [1.0.0-alpha.3] - 2026-12-18

### Fixed

- `import "@climateriskcommons/crc-viz/maps/vite"` can no longer be dropped from a production build. The package's `sideEffects` list named the removed `setup-worker.ts` and not the new helper, so a bundler could remove the import and leave MapLibre without its worker.
- A new score on the `SpeedometerChart` moves the needle from where it was. The score-driven text alternatives were counted as a change to the drawing, which rebuilt the gauge and swept the needle up from zero.
- A hover or focus change on the `SpeedometerChart` no longer counts as a sweep in progress, so a resize just after it keeps the needles in place instead of sweeping them from zero again.
- A second tap on a `SpeedometerChart` entity's name closes its panel. Focus and hover, which a tap also triggers, were holding it open.

### Internal

- The package check also fails when the built Vite app never passes the MapLibre worker URL to MapLibre.

## [1.0.0-alpha.2] - 2026-12-17

### Breaking changes

- The map no longer imports its MapLibre worker with Vite's `?worker&url`, so it builds with other bundlers too. Tell MapLibre where the worker is once, before the first map renders. In a Vite app, add `import "@climateriskcommons/crc-viz/maps/vite";`. Elsewhere, call the new `setMapWorkerUrl(url)` from `/maps`. Without either, the map cannot start its worker. The README shows how to get the URL in each bundler.

### Internal

- The package check also builds the map with webpack 5.

## [1.0.0-alpha.1] - 2026-12-17

### Fixed

- The `DonutChart` slices no longer flicker when the chart's container is resized. The 150 ms hover colour fade also ran on every resize; a resize now redraws at once.

## [1.0.0-alpha.0] - 2026-12-17

### Breaking changes

The package now exports only the charts and the map. If your code imports a name listed under "Removed exports", it no longer compiles; the rest of this list is changes in behaviour and types. The `@climateriskcommons/crc-viz/maps/source` entry exports the same names as `/maps`. No prop of a component was removed or renamed.

**Removed exports.** These are internal now, with no replacement. Copy the few lines you need into your app, or ask for the component to do it.

- From `@climateriskcommons/crc-viz/maps`:
  - `h3ToPolygon`, `h3ToHex` and `toFeatureCollection`. `CRCMap` places records by their H3 index or lat/lon fields itself, so it needs no helper from you.
  - `formatCompact`, `mergeLayers`, `sortLayers` and the layer type helpers (`MAP_LAYER_TYPE_META`, `getMapLayerTypeMeta`, `mapLayerTypeFromMvtGeometry`, `refineLayerType`).
  - The PMTiles helpers (`archiveBounds`, `archiveToLayers`, `usePmtilesProtocol`).
  - The base map style types and helpers (`BaseMapStyle`, `BaseMapUiStyle`, `BaseMapOption`, `getBaseMapUiStyle`, `getBaseMapTooltipStyle`) and `getLabelColour`.
  - The building blocks of the map's panels: `LayerControl`, `MapLegend`, `MapTooltip`, `SizeLegend`, `MapLoadingBar` and the like.
- From `@climateriskcommons/crc-viz/charts`: `densityCurve`, `buildHistogramBars`, `squareRootBinWidth`, `formatValueText`, `DEFAULT_CURVE_COLORS` and `DEFAULT_DONUT_MIN_SHARE_PERCENT`.

Still exported: `CRCMap`, `CRCMapView`, `ConfigControl`, `useCRCMapState`, the seven charts, the types of their props, and the two ten-colour ramps `CLIMATE_RISK_COLOURS` and `IMPACT_CLIMATE_RISK_COLOURS`, from `/charts` (for `SpeedometerChart` `segmentColors`), as before, and now also from `/maps` (for a layer's `colorScheme`).

**Behaviour.**

- `CRCMap` loads the large `h3-js` library (about 66 KB gzipped) on demand, only for data that has H3 indices and no geometry, so an app that plots no H3 data never downloads it. The first H3 data in a page waits briefly for the library to load. A bundler that cannot split code, or a page that blocks dynamic imports, needs to allow it; a single-file bundle (such as an IIFE build) includes the library and loads it without a network request.
- `SpeedometerChart` `ariaLabel` defaults to the name and score of each entity instead of "Speedometer". Pass `ariaLabel="Speedometer"` to keep the old text.

**Types.**

- `DonutChart` `onSliceClick` receives `DonutSlice & { value: number }`. A slice without a value is never drawn, so it never reaches the callback; code that reads `slice.value` as `number | null | undefined` can drop the check.
- `DonutSlice.value`, `DistributionSeries.values` and `BarLineChart` series `values` now include `undefined` and `NaN` (and `null` where it was not allowed). Code that reads these fields from your own data and expects `number` needs a check; code that only passes data in is unaffected.

### Added

- An `ariaLabel` prop on `CurveChart`, `BarLineChart`, `DensityAreaChart`, `HistogramChart`, `RidgelineChart` and `DonutChart`: the text alternative a screen reader reads for the chart. Without it the chart describes itself, from its kind, axis titles and series names. The chart's wrapper (the ring, for `DonutChart`, so its legend buttons stay reachable) has `role="img"`. Before, the canvas charts had no text alternative.
- `SpeedometerChart`: the panel under an entity's name opens when the name gets keyboard focus and closes with Escape (which returns the focus to the name), as hover does with the mouse. The name is a button only when it has a panel, with `aria-expanded`, and the panel is a labelled group. A needle with `needleHref` is a link with its own accessible name, and the gauge is then a group, not an image, so the link can be reached.
- `CurveInputPoint`, exported: a `CurveChart` point as `points` accepts it, with an `x` or `y` that may be `null`, `undefined` or `NaN`.
- `DonutChart` `noDataLabel` prop: the centre text when no slice has a value. Default "No data".
- Stories: "Null, undefined and NaN values" for `DensityAreaChart`, `HistogramChart`, `RidgelineChart`, `BarLineChart` and `DonutChart`, "Null, undefined and NaN coordinates" for `CurveChart`, and `NoData` for `DonutChart`.

### Changed

- `DistributionSeries.values`, `BarLineChart` series `values` and `DonutSlice.value` also accept `undefined` and `NaN` (and `null` where it was not allowed). A `CurveChart` series' `points` take `CurveInputPoint`.
- `DonutChart` `onSliceClick` receives `DonutSlice & { value: number }`: a slice without a value is never drawn, so it never reaches the callback.
- `densityCurve` pools samples above 2,000 values into 4,000 fine bins before estimating, so its cost no longer grows with the sample size. Curves of such samples differ from the exact ones by far less than a pixel; samples of 2,000 or fewer are unchanged.
- The base map previews in the Settings panel are WebP images (about 10 KB in all) instead of PNGs (about 95 KB), at the same 240 × 110 pixels and with no visible difference. They are inlined into `maps.js` as base64, so the file drops by 113 KB raw and 85 KB gzipped.
- A `DonutChart` with no real value left is a grey ring with "No data" in the centre; it used to be empty.
- `CRCMap` loads the `h3-js` library on demand, only when the data has H3 indices and no geometry, instead of importing it up front. Data without H3 indices never loads it. The first H3 data shown in a page waits briefly for the library to load, and a failed load shows the map's existing "Could not read archive" message.
- Internal: tests for the map's layer logic (sorting, merging, the Settings panel's edits, layer types, tooltip formats) and, in a DOM, for the speedometer's keyboard behaviour and text alternatives, the donut's legend and "No data" ring and the ridgeline's text alternative. 66 new tests in all. Test files are no longer in the published package.
- Internal: CI installs the packed tarball into a throwaway Vite + Tailwind v4 app, with React 18 and with React 19, builds an app that imports every entry point and server-renders it (`npm run check:package -- <react major>`). It checks that the tarball has every file its `exports` name, that `tailwind-tokens.css` applies and that the MapLibre worker is emitted.
- Internal: tests render every chart, and the map, to a string with no DOM, as a server does, so a use of `window` or `document` during render fails the build.
- Internal: CI runs `npm run typecheck` and `npm test` on every pull request, and the release workflow runs them before packing. New `typecheck` script.
- Internal: the base map tile and panel styles, and the speedometer's size-step list, are defined once and shared instead of copied between files.

### Bundle size

Sizes of the library build (`dist`, before a consuming app minifies it). All dependencies are external, so these are this package's own code.

| File | Before | After |
|---|---|---|
| `maps.js` | 284 KB (139 KB gzipped) | 166 KB (51 KB gzipped) |
| `charts.js` | 103 KB (29 KB gzipped) | 105 KB (30 KB gzipped) |

- `maps.js` shrinks by 118 KB raw and 88 KB gzipped: 113 KB raw and 85 KB gzipped from the base map previews, the rest from the helpers that are no longer exported. The base map previews in the Settings panel were three PNGs inlined as base64, 127 KB of the file; they are now WebP images of the same size (see Changed).
- The `h3-js` library is external, so it is not in these figures, but it is in the size of an app that uses the map. `maps.js` used to import it up front; it now imports it on demand (see Breaking changes), which takes about 66 KB gzipped off the app's main bundle when no H3 data is plotted.
- `charts.js` grows by about 2.5 KB raw and 0.7 KB gzipped: the handling of missing values in the distribution, donut, curve and bar-line charts, the no-data ring on `DonutChart`, and the sliding-window density estimate.

### Fixed

- `DensityAreaChart`, `HistogramChart` and `RidgelineChart` ignore `null`, `undefined` and `NaN` values instead of reading them as zero. The curves and bins match those of the real values alone, and a series with none left shows "Label: No data".
- `densityCurve` no longer overflows the call stack on samples of about 100,000 values or more.
- `DonutChart`: one slice with a `null`, `undefined` or `NaN` value no longer blanks the whole ring; the slice is left out.
- `CurveChart` skips points with a missing coordinate, and the line joins its neighbours. A series left with no points shows "No data".
- `BarLineChart` leaves a gap for `undefined` and `NaN` values, as it does for `null`.
- `SpeedometerChart` no longer sends the needles back to zero and sweeps them up again each time the chart is resized, which pinned them at zero during a window drag. A first draw, or a value that changes, still animates.
- `CRCMap`: moving the pointer over features no longer rebuilds the map's sources and layers on every mouse move. The clustered GeoJSON copies are built once, so `react-map-gl` no longer compares them on each move, which made hover cost grow with the number of features. The legend extent compares layer by layer instead of with `JSON.stringify`.
- `CRCMap` picks the legend ramp length with media queries, which report only when the window crosses 1280px or 1536px, instead of a `resize` listener that runs on every frame. The thresholds are unchanged, and the window width is used where `matchMedia` is missing.
- `CRCMap`: keep the per-layer clustered GeoJSON memoized independently of `range`, so panning and zooming do not refilter every point or hand the map new data to compare; abort in-flight JSON fetches on source change or unmount; deduplicate concurrent VELO basemap style fetches; reuse a single canvas and `Path2D` when drawing cluster pins; and precompute `hazardFor` lookup tables once at module load.
- `MapTooltip`: skip redundant dimension state updates in `useDimensions` when tooltip size has not changed (avoiding a double synchronous render on every mouse move), and guard `window.matchMedia` for environments without it.
- `MapLegend` and `ConfigControl`: guard `document` access in `MapLegend` text measurement for SSR, divide label positions by `intervalCount` instead of `legendInterval` (preventing `NaN` when `0`), and use index-qualified keys on colour swatches.
- `archiveToLayers`: clamp `centerLat` to Web Mercator bounds in `lonLatToTile` so polar centre coordinates do not produce `NaN` tile indices.
- `densityCurve`: evaluate the Gaussian kernel over a sliding `±6σ` window on sorted centres/bins (eliminating O(samples × bins) full scans), reuse the sorted array, track the peak in-loop, and return `[]` for all-negative samples instead of `NaN`.
- `RidgelineChart`, `DensityAreaChart` and `HistogramChart`: filter finite values once per series instead of multiple passes; compute `RidgelineChart`'s x-domain from curve endpoints without `Math.min(...xs)` stack-overflow risk, memoize truncated row labels instead of re-measuring on every hover, and guard `document`/`window` access for SSR.
- `SpeedometerChart`: avoid scheduling a `setState` on every `mousemove` when the hovered needle is already focused.

## [0.6.0] - 2026-12-11

### Added

- **`SpeedometerChart`**: the half-circle gauge of the Velo summary page, drawn with d3 as SVG. One needle, or two to compare an entity with a benchmark, with the pill, name and score of each underneath, a tooltip on each needle in the same style as the other charts' (`uiStyle`, `tooltip` on an entity to change what it says), Velo's hover panel with the table, distribution and attribution icons (`analysis` on an entity), or your own content (`popover`). Takes `focus`, `benchmark`, `middleLabel`, `segmentColors`, `segmentValueFormatter`, `focusNeedleColor`, `benchmarkNeedleColor`, `showTooltip`, `uiStyle`, `showPopover`, `showPill`, `showTitle`, `showValue`, `showMiddleLabel`, `animationMs`, `tickFontSize` and `ariaLabel`.
- `SpeedometerChart` `fitHeight` prop: shrink the chart to fit the height of its container as well as the width. The text under the gauge and the hover panels take the size that suits the smaller gauge.
- `SpeedometerChart` hover panels scale down on narrow charts, stay inside the chart sideways, and with `fitHeight` get the room they need below the gauge.
- `SpeedometerChart` sizes its text, needles and spacing from its own width, not the window's, so it adapts to its container from 300px up (a 320px phone with 10px of padding each side); with `fitHeight` the gauge does not shrink below 300px wide. The pill, name and score of each entity are centred under its end of the arch at every width, and the pills shrink to fit. On the widest charts the text under the gauge and the hover panels grow, up to 1.5 times the base size at 1100px and above.
- `SpeedometerChart` stories: `DataSwitch`, `CustomColours`, and `Responsive` and `ResponsiveGaugeOnly`, a box with width and height sliders, a draggable corner and a size readout (down to 300 × 300; the gauge-only one goes down to 100 × 100 to show the chart below its supported size).
- `CLIMATE_RISK_COLOURS` and `IMPACT_CLIMATE_RISK_COLOURS`, the gauge's two segment colour ramps.
- The built `charts.js` carries the react-d3-speedometer MIT notice, as its licence asks.
- Dependencies on `d3-selection`, `d3-transition`, `d3-ease`, `d3-format` and `d3-interpolate`.

### Changed

- Filled square swatches in the tooltip have a thin grey outline, so a dark colour stays visible on the dark card and a pale one on the light card. This applies to every chart's tooltip.
- Map settings on the dark base map: selected options (fill and stroke buttons, base map tile, open layer, open dropdowns) use a lighter blue (`--color-indicators-active-dark`) so the outline and fill show against the dark panel. The light panel is unchanged.

## [0.5.0] - 2026-12-02

### Added

- **`DensityAreaChart`**: overlaid kernel density areas for one or more distributions, with a gradient fill, a line at each percentile, an optional baseline and a grow-in animation.
- **`HistogramChart`**: overlaid histograms built on `BarLineChart`, with a shared bin width, a thin white bar edge, a count or percent mode, and a line at each percentile. Takes `edgePadding` and `baselineGap` to set the gap to the axes (`0` for flush bars).
- **`RidgelineChart`**: stacked, overlapping densities on a shared x axis, one row per series, drawn with d3 as SVG. Has a grow-in animation and an `overlap` prop.
- `DistributionSeries`, the input of the three distribution charts: `{ id, label, values, percentile?, color? }`. The charts estimate or bin the raw `values` themselves.
- `densityCurve`, `buildHistogramBars` and `squareRootBinWidth` are exported for building the same curves and bins elsewhere. The `DistributionSeries` and `ReferenceLine` types are exported too.
- `BarLineChart` props: `overlap` (draw bar series on top of one another), `borderColor` and `borderWidth` on bar series, `barPercentage`, `referenceLines` (lines across the plot), `maxCategoryTicks` (skip category labels evenly), `showTooltip` and `legendGap`.
- `showTooltip` on `CurveChart`. Tooltips stay on by default, except on `DensityAreaChart`, where they are off by default.
- `uiStyle` (`"dark"` or `"light"`) tooltip theme on every new chart.
- Dependencies on `d3-shape` and `d3-array`.

### Changed

- **Axis titles now include the chart's `unit` automatically** on `CurveChart` (y axis) and `BarLineChart` (value axis). A chart that passes `unit="%"` and `valueTitle="Share of assets"` now shows "Share of assets (%)". A title that already mentions the unit is left as it is, and a unit without a title shows just `(unit)`.
- The shared tooltip is split into a part that does not depend on Chart.js, so the ridgeline chart uses the same look, and it now rebuilds its markup only when its content changes.

### Fixed

- The tooltip shadow is softer.

### Documentation

- README: new sections for the distribution charts and the new props, and the unit-on-axis rule.
- Storybook: one story per distribution chart so its controls show, autodocs enabled, docs scrolling fixed, maps rendered in iframes, and neutral sample data and names in all chart stories.

[1.0.0-alpha.5]: https://github.com/RiskThinking/crc-viz/releases/tag/v1.0.0-alpha.5
[1.0.0-alpha.4]: https://github.com/RiskThinking/crc-viz/releases/tag/v1.0.0-alpha.4
[1.0.0-alpha.3]: https://github.com/RiskThinking/crc-viz/releases/tag/v1.0.0-alpha.3
[1.0.0-alpha.2]: https://github.com/RiskThinking/crc-viz/releases/tag/v1.0.0-alpha.2
[1.0.0-alpha.1]: https://github.com/RiskThinking/crc-viz/releases/tag/v1.0.0-alpha.1
[1.0.0-alpha.0]: https://github.com/RiskThinking/crc-viz/releases/tag/v1.0.0-alpha.0
[0.6.0]: https://github.com/RiskThinking/crc-viz/releases/tag/v0.6.0
[0.5.0]: https://github.com/RiskThinking/crc-viz/releases/tag/v0.5.0
