# crc-viz

A shared library of reusable data visualization components for Climate Risk Commons (CRC) and RiskThinking.ai products.

Components are grouped by type, and consumers import only what they use, so unused code stays out of their bundles. Maps and charts are available today.

## Maps

```bash
npm install @climateriskcommons/crc-viz
```

`react` and `react-dom` (18 or 19) are peer dependencies. The map's markup uses Tailwind CSS v4 classes. Add MapLibre's stylesheet and the tokens, and tell Tailwind to scan the package, in your main stylesheet:

```css
@import "tailwindcss";
@import "maplibre-gl/dist/maplibre-gl.css";
@import "@climateriskcommons/crc-viz/maps/tailwind-tokens.css";
@source "../node_modules/@climateriskcommons/crc-viz/dist";
```

No file the package publishes imports a stylesheet or a bundler-specific URL, so it loads in any dev server or server render with no extra configuration. The two things the map needs from your app are the stylesheet above and the worker URL below. The charts need neither.

### The MapLibre worker

MapLibre runs in a web worker, and the page has to tell it where that file is. In your app's own code, once, before the first map renders, pass the URL of `maplibre-gl/dist/maplibre-gl-worker.mjs` to `setMapWorkerUrl`.

**Vite:**

```ts
import workerUrl from "maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url";
import { setMapWorkerUrl } from "@climateriskcommons/crc-viz/maps";

setMapWorkerUrl(workerUrl);
```

**webpack 5, Parcel or Rollup (with an asset plugin):** the `new URL(...)` form emits the file for you.

```ts
import { setMapWorkerUrl } from "@climateriskcommons/crc-viz/maps";

setMapWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).href);
```

**Anywhere else:** copy the file into your public folder and pass its path, for example `setMapWorkerUrl("/maplibre-gl-worker.mjs")`.

With a framework that renders on the server, run this where the browser code runs, or behind a `typeof document !== "undefined"` check. The package check runs Vite's dev server, a production build and a server render, and builds a webpack 5 app, on every pull request.

### Usage

`CRCMap` is the map with the Settings control (base map, layer visibility and styles). Give it a parent with a height, because it fills its container.

```tsx
import { CRCMap } from "@climateriskcommons/crc-viz/maps";

export function Example() {
  return (
    <div style={{ height: 600 }}>
      <CRCMap
        source="https://example.com/data.pmtiles"
        layers={[{ id: "zcta", visKey: "AWATER10", title: "Water area", unit: "m²" }]}
      />
    </div>
  );
}
```

`CRCMapView` is the map alone. Its base map and layer edits are controlled by props, so you can drive it from your own controls. `useCRCMapState` holds that state: spread `viewProps` onto the map and call its setters from your UI.

```tsx
import { CRCMapView, useCRCMapState } from "@climateriskcommons/crc-viz/maps";

const state = useCRCMapState("light");
<CRCMapView source={file} {...state.viewProps} />;
// state.setBaseMap("dark"), state.toggleLayer("zcta"), state.patchEdit("zcta", { name: "Water" })
```

### Props

`CRCMap` accepts every `CRCMapView` prop except `baseMap`, `basemapVisible`, `edits` and `onLayersChange` (it manages those itself), plus the two it adds.

#### `CRCMapView`

| Prop | Type | Default | Description |
|---|---|---|---|
| `source` | `string \| File \| object` | required | The data to plot. A `.pmtiles` archive (https URL, `pmtiles://` URL, `File` or blob URL), a GeoJSON or JSON file (URL or `File`), or an already-parsed GeoJSON object or array of records. JSON records without geometry are placed by an H3 index field (`h3`, `hex_id`, ...) or by `lat` / `lon` fields. The `h3-js` library is loaded only when the data has H3 indices. |
| `format` | `"pmtiles" \| "geojson" \| "json"` | guessed | Force the format when it can't be guessed from the file name. |
| `layers` | `({ id: string } & LayerStyle)[]` | none | Per-layer, per-field overrides, matched to the discovered layers by `id`. Unset fields keep their computed defaults. See [Layer style](#layer-style). |
| `layerOrder` | `string[]` | polygon, h3, line, point | Layer ids in draw order, bottom to top. Layers not listed draw beneath the listed ones, in their inferred order. |
| `bbox` | `[west, south, east, north]` | data bounds | In degrees. The view fits to it on load and whenever it changes. When omitted, the view fits to the archive's bounds, or to the extent of the loaded data if the archive has none. |
| `basemapStyle` | `string \| StyleSpecification` | Carto Positron | MapLibre style (URL or style object) that replaces the Default and Light base maps. Pass an inline style to draw without a tile server. |
| `crcData` | `boolean` | `true` | The data is CRC data. Tooltips show the horizon (year) and pathway as chips under the header, and risk value keys (`dcr_score`, `cvar_95`, `expected_impact`, or any key containing "risk") get the risk colours with an equal-interval legend. |
| `uiStyle` | `"light" \| "dark"` | `"light"` | Legend and tooltip theme, used to pick the base map when `baseMap` isn't set. Otherwise the theme follows `baseMap`. |
| `baseMap` | `"default" \| "light" \| "dark"` | `"default"` (`"dark"` when `uiStyle` is `"dark"`) | Selected base map. |
| `basemapVisible` | `boolean` | `true` | Whether the base map is drawn at all. |
| `edits` | `Record<string, LayerEdit>` | `{}` | Per-layer edits (visibility, name, colours, ...) applied over the layers, keyed by layer id. See [Layer edits](#layer-edits). |
| `onLayersChange` | `(layers: MapLayer[]) => void` | | Called with the resolved layers (discovered, merged with `layers`, edits applied) whenever they change. Use it to build your own layer controller. |
| `showTooltip` | `boolean` | `true` | Show the hover tooltip. `false` turns it off for every layer. A layer's own `tooltip: false` still applies when this is `true`. |
| `height` | `number \| string` | `"100%"` | Height of the map. The default fills the container, which needs a height of its own. Pass a number (px) or any CSS length for a fixed size. |
| `className` | `string` | | Class name for the outer element. |

#### CRC defaults inferred from the data

Every field of `layers` is optional because the map works out defaults from the data:

- **Value key (`visKey`).** The first rule that fits wins: CRC risk scores (`dcr_score`, `cvar_*`, ...), a field that names a known hazard, `value_rp*`, `depth`, a `score` or `risk` field, a field ending in a unit (`water_level_m`), then a hazard named by the layer id or the file name. If nothing fits, the first numeric field is used. Point layers with a confidence field are sized by it instead. Id-like fields are skipped when choosing the default, and the numeric `lat` / `lon` fields are never offered as value keys in Settings.
- **Hazard.** Read from the field key, the layer id, or the `.pmtiles` file name (`global_frost_days_building_points.pmtiles` is Extreme Cold). It sets the legend title and its info hint, the tooltip title and icon, the colour ramp and the unit. When `source` is a `File`, its name is used.
- **Unit.** The hazard's own unit, else a unit named in the field key, the layer id or the file name (`days`, `mm`, `K days`, ...). A single letter such as `m` only counts at the end of a key. `fieldInfo` and `unit` set explicitly always win.
- **Counts.** A field that reads as a count (`building_count`, `events`, ...) gets no unit, and the tooltip shows it in full (`9,033,662`, not `9M`).
- **Empty tooltips.** A tooltip with nothing to show (no title, rows, footer or coordinates) isn't drawn.

#### Added by `CRCMap`

| Prop | Type | Default | Description |
|---|---|---|---|
| `controls` | `boolean` | `true` | Show the Settings control. |
| `controlsPlacement` | `"above-right" \| "above-left" \| "overlay-top-right" \| "overlay-top-left"` | `"above-right"` | Where the Settings control sits. `above-*` puts it in a bar just above the map; `overlay-top-*` floats it over the map's upper corner. `height` covers the whole component, bar included. |

#### Layer style

Fields of each `layers` entry. Every field is optional, and unset fields fall back to the computed default.

| Field | Type | Description |
|---|---|---|
| `id` | `string` | Required. For PMTiles it is the `vector_layers[].id` (the MapLibre source layer). For GeoJSON and JSON it is one of `points`, `lines`, `polygons`, `hexagons`. |
| `visKey` | `string` | Feature property driving a data-driven colour ramp. Omit for a flat `fillColor` / `strokeColor`. |
| `colorScheme` | `string \| string[]` | Colours applied across the range of `visKey`. |
| `min`, `max` | `number` | Range of the colour ramp. |
| `legendScale` | `"linear" \| "equal-interval"` | `equal-interval` splits `[min, max]` into equal-width classes with one flat swatch per colour, in the legend and on the map. Default `linear`: a continuous ramp. |
| `percent` | `boolean` | Values are 0–1 fractions, and legend labels show them as percentages. |
| `unit` | `string` | Unit shown after the legend title and with tooltip values. |
| `fieldInfo` | `Record<string, { label?: string; unit?: string; legendScale?: "linear" \| "equal-interval" }>` | Label, unit and legend scale per field key; a field's `legendScale` applies when it is the `visKey` and overrides the layer's `legendScale`. Checked before any unit is guessed from the hazard table or the key name, and overrides `unit` for the `visKey`. Use `unit: ""` for a unitless field. |
| `title` | `string` | Legend title shown below the ramp, before the unit. Defaults to `visKey`. |
| `fillColor`, `fillOpacity` | `string`, `number` | Flat fill (polygon, hexagon) or point fill when `visKey` isn't set. |
| `strokeColor`, `strokeWidth` | `string`, `number` | Outline (polygon, hexagon), stroke (point), or the line's own colour (line). |
| `radius` | `number \| string` | Point layers only. A fixed pixel radius, or a feature property to scale by. |
| `visible` | `boolean` | Show or hide the layer. |
| `type` | `"heatmap" \| "symbol" \| "cluster" \| "fill-extrusion"` | How to render the layer, overriding its geometry default. Points: `heatmap`, `symbol` (text label from `labelKey`), `cluster` (GeoJSON and JSON only). Polygons and hexagons: `fill-extrusion` (height from `heightKey`). |
| `countKey` | `string` | `cluster` layers whose features are already aggregated centroids: the property holding each one's asset count. The pins show it as their label and aren't clustered again. |
| `labelKey` | `string` | `symbol` layers: property shown as the label. |
| `heightKey` | `string` | `fill-extrusion` layers: property giving the height in metres. Defaults to `visKey`. |
| `order` | `number` | Draw order, lower first (bottom). Defaults to the kind rank: polygon 0, hexagon 1, line 2, point 3. |
| `tooltip` | `LayerTooltip \| false` | Hover tooltip content, or `false` to turn the tooltip off for this layer. |

#### Layer tooltip

| Field | Type | Description |
|---|---|---|
| `valueKeys` | `string[]` | Feature properties to list, in order. Defaults to every property. |
| `keyAliases` | `Record<string, string>` | Display label per property key. |
| `formatValues` | `Record<string, (value) => string \| number>` | Formatter per property key. Keys with a formatter render as metrics, and keys without one render in the footer. |
| `swatchColours` | `Record<string, string>` | Swatch colour per metric key. |
| `titleKey` | `string` | Property shown as the supertitle (the line above the title). When unset, the first property with "name" in its key is used. |
| `title` | `string` | Fixed header title. Defaults to the hazard name inferred for the layer. |
| `supertitle` | `string` | Fixed supertitle. Overrides the name field. |
| `footerKeys` | `string[]` | Keys forced into the footer. |

#### Layer edits

What the Settings panel changes on one layer. `edits` is a record of these keyed by layer id, and every field is optional.

| Field | Type | Description |
|---|---|---|
| `name` | `string` | Display name in the Layers and Settings lists. |
| `fillMode` | `"none" \| "solid" \| "gradient"` | Fill mode (polygon, hexagon, point) or colour mode (line). |
| `strokeMode` | `"none" \| "solid"` | Outline mode. |
| `fillColor`, `strokeColor` | `string` | Flat colours. |
| `strokeWidth` | `number` | Outline width. |
| `visKey` | `string` | Field driving the "By key" fill. |
| `metricLabel`, `metricUnit` | `string` | Legend and tooltip label for the "By key" field, and the unit shown after it. |
| `schemeId`, `colorScheme` | `string`, `string[]` | The colour scheme and its colours. |
| `radius` | `number \| string` | Point layers: fixed pixel radius, or a numeric field to scale by. |
| `visible` | `boolean` | Show or hide the layer. |

## Charts

Import charts from `@climateriskcommons/crc-viz/charts`: `CurveChart`, `BarLineChart`, `DensityAreaChart`, `HistogramChart`, `RidgelineChart`, `DonutChart` and `SpeedometerChart`. Every chart fills its container, so give it a parent with a height (the speedometer fills the width and its height follows). Except for the donut chart, which has its own hover readout, they share one tooltip look (the map tooltip's) and a `showTooltip` prop to turn it off. The speedometer's needle tooltip uses it too. `RidgelineChart` and `SpeedometerChart` are drawn with d3 as SVG; the others use Chart.js.

A chart's `unit` is always shown on its value axis: `Title (unit)` is added to the axis title unless the title already mentions the unit (`"Depth (m)"` stays as it is), and a unit without a title shows just `(unit)`. Since 0.5.0 this also applies to `CurveChart` and `BarLineChart`, so an existing chart that passes `unit` and a title now shows "Title (unit)".

**Accessibility.** Every chart has a text alternative for screen readers, set with its `ariaLabel` prop. Without one the chart describes itself: its kind, the axes it plots and the names of its series, ridges or slices ("Bar chart of Rainfall (mm) by Year. 2 series: Baseline, 2050. 12 categories."). Pass your own when the chart sits in a page that says more, for example what the numbers mean for the reader. On `SpeedometerChart` the default gives each entity's name and score, the panel under an entity's name opens when it gets keyboard focus (Tab) and closes with Escape, and a needle that is a link (`needleHref`) is a tab stop with its own name.

`CurveChart` draws one or more line series on a shared x/y plot, with a tooltip, legend and optional reference lines. Give it a parent with a height, because it fills its container.

```tsx
import { CurveChart } from "@climateriskcommons/crc-viz/charts";

<div style={{ height: 360 }}>
  <CurveChart
    series={[
      { id: "a", label: "Series A", points: [{ x: 10, y: 0.4 }, { x: 100, y: 1.2 }] },
      { id: "b", label: "Series B", dashed: true, points: [{ x: 10, y: 0.3 }, { x: 100, y: 0.9 }] },
    ]}
    xTitle="X axis"
    yTitle="Y axis"
    unit="m"
  />
</div>;
```

### CurveChart props

| Prop | Type | Description |
|---|---|---|
| `series` | `CurveSeries[]` | The lines to draw (required). See below. |
| `xScale` | `string` | X axis scale: `"log"` or `"linear"`. Default `linear`. |
| `formatX` | `(x: number) => string` | Tooltip heading for an x value. Default: the x value. |
| `xTitle`, `yTitle` | `string` | Axis titles. |
| `unit` | `string` | Shown after the value in the tooltip, and added to the y axis title (see above). |
| `valueDecimals` | `number` | Round tooltip values down to this many decimals (0 = whole number). |
| `markers` | `{ x: number; label: string }[]` | Vertical reference lines at the given x values. |
| `fontSizes` | `{ tick?: number; title?: number; legend?: number }` | Text sizes in px. Defaults 13, 14 and 14. |
| `legendPosition` | `string` | `"top"`, `"bottom"`, `"left"` or `"right"`, or `"none"` to hide the legend. Default `top`. |
| `uiStyle` | `"dark" \| "light"` | Tooltip theme, as on the map tooltip. Default `dark`. |
| `showTooltip` | `boolean` | Show the tooltip on hover. Default `true`. |
| `tooltipMode` | `string` | `"point"` shows only the hovered dot; `"x"` shows every series' value at the hovered x. Default `point`. |
| `colorScheme` | `string \| string[]` | Colours for series that set no `color`: a colour scheme id (e.g. `softBlue`) or a list of colours, spread along the ramp in series order. Without it, up to three series use the `softBlue` ramp and four or more use the default categorical palette. |

#### CurveSeries

| Field | Type | Description |
|---|---|---|
| `id`, `label` | `string` | Series key and legend label. |
| `points` | `{ x: number; y: number }[]` | The line's points. A point whose `x` or `y` is `null`, `undefined` or `NaN` is skipped, and the line joins its neighbours. An empty series shows "Label: No data". |
| `color` | `string` | Line colour. Overrides `colorScheme`. |
| `dashed` | `boolean` | Draw the line dashed. |

### BarLineChart

`BarLineChart` draws one or more bar series over shared categories, with optional lines on the same value axis (for example a benchmark to compare against). Several bar series sit side by side within each category, or stack with `stacked`; set `orientation` for vertical or horizontal bars. Like `CurveChart`, it fills its container.

```tsx
import { BarLineChart } from "@climateriskcommons/crc-viz/charts";

<div style={{ height: 360 }}>
  <BarLineChart
    categories={["0-10%", "10-20%", "20-30%"]}
    bars={[
      { id: "2050", label: "2050", values: [42, 27, 15] },
      { id: "2090", label: "2090", values: [30, 28, 20] },
    ]}
    lines={[{ id: "bench", label: "Benchmark", values: [35, 30, 18], stepped: true, fill: true }]}
    orientation="horizontal"
    unit="%"
  />
</div>;
```

| Prop | Type | Description |
|---|---|---|
| `categories` | `string[]` | Category labels, shared by every series (required). |
| `bars` | `BarSeries[]` | Bar series (required): `{ id, label, values, color?, opacity? }`. `values` has one entry per category; `null`, `undefined` or `NaN` leaves a gap. `color` is one colour or an array with one colour per category; `opacity` (0 to 1) makes the bars translucent; `borderColor` and `borderWidth` (px, default 0) outline each bar. |
| `lines` | `LineSeries[]` | Lines drawn over the bars: `{ id, label, values, color?, dashed?, stepped?, fill? }`. `stepped` draws a step outline on the bar edges (a histogram outline, e.g. a benchmark); `fill` tints the area under the line. |
| `orientation` | `"vertical" \| "horizontal"` | Categories on the x axis (default) or the y axis. |
| `stacked` | `boolean` | Stack the bar series within each category instead of placing them side by side. Lines are never stacked. Default `false`. |
| `barPercentage` | `number` | Share of its slot that each bar fills, from 0 to 1. `1` makes neighbouring bars touch, so any gap comes from the bars' `borderWidth`. Default `0.95`. |
| `barWidth` | `number` | Share of each category's width taken by the bars, from 0 to 1. Several bar series split it between them. Default `0.8`. |
| `edgePadding` | `number` | Empty space before the first and after the last category, in category widths, so bars do not touch the axes. `0` turns it off. Default `0.25`. |
| `baselineGap` | `number` | Gap in px between the bars and the category axis, the same in both orientations. Zero stays on its gridline. Ignored when data goes below zero. `0` turns it off. Default `3`. The gridline at zero is not drawn. |
| `tooltipMode` | `string` | `"point"` shows only the hovered bar or line point; `"category"` shows every series at the hovered category, including stepped lines, which have no points to hover. Default `point`. |
| `overlap` | `boolean` | Draw the bar series on top of one another, each at full category width, instead of side by side. Pair with `opacity`, as in an overlaid histogram. Default `false`. |
| `referenceLines` | `ReferenceLine[]` | Lines across the plot, `{ value, color, label?, width? }`, with `value` in category-index units: `0` is the centre of the first category, `0.5` the edge between the first and second, and fractions work. Vertical for vertical bars, horizontal otherwise. |
| `maxCategoryTicks` | `number` | Show at most this many category labels, skipping evenly. Without it every category is labelled, which suits a few categories but not dozens of bins. |
| `showTooltip` | `boolean` | Show the tooltip on hover. Default `true`. |
| `legendGap` | `number` | Extra space in px between the legend and the plot. Default `0`. |
| `showXTicks`, `showYTicks` | `boolean` | Show the tick marks beside the x or y axis labels. Default `false` for both. |
| `categoryTitle`, `valueTitle` | `string` | Axis titles. |
| `valueTickSuffix` | `string` | Appended to value-axis tick labels, e.g. `"%"`. |
| `unit`, `valueDecimals` | | Tooltip unit and rounding, as on `CurveChart`. The unit is also added to the value axis title. |
| `fontSizes`, `legendPosition`, `uiStyle` | | As on `CurveChart`. |
| `colorScheme` | `string \| string[]` | Colours for bar series without a `color`, as on `CurveChart`. Lines without a `color` use the default palette after its first entry. |
| `onCategoryClick` | `(index: number, category: string) => void` | Called when a bar or line point is clicked. |

### Distribution charts

`DensityAreaChart`, `HistogramChart` and `RidgelineChart` plot the same input: a list of `DistributionSeries`, each holding raw sample values. They do the estimating or binning themselves, so pass the samples, not a curve or a histogram.

```tsx
import { DensityAreaChart, HistogramChart, RidgelineChart } from "@climateriskcommons/crc-viz/charts";

const series = [
  { id: "a", label: "Series A", values: samplesA, percentile: 12, color: "#37bed6" },
  { id: "b", label: "Series B", values: samplesB, percentile: 18, color: "#6DD58C" },
];

<div style={{ height: 420 }}>
  <DensityAreaChart series={series} unit="units" baseline={9} xTitle="Value (units)" />
</div>;
```

#### DistributionSeries

| Field | Type | Description |
|---|---|---|
| `id`, `label` | `string` | Series key and name. |
| `values` | `(number \| null \| undefined)[]` | Raw sample values. `null`, `undefined` and `NaN` are ignored, not read as zero. A series with no real values shows as "Label: No data". |
| `percentile` | `number` | Marked with a vertical line, and shown in the legend entry as "Label: 12 unit". Series sharing a value share a line. |
| `color` | `string` | Series colour. Defaults to the categorical palette. |

#### Props shared by the distribution charts

| Prop | Type | Description |
|---|---|---|
| `series` | `DistributionSeries[]` | The distributions to plot (required). |
| `unit` | `string` | Unit of the values. Appended to percentile values in the legend and the baseline label, and added to the `xTitle` axis title unless it already mentions it. |
| `baseline` | `number` | A black reference line labelled "Baseline: value unit", shown unless a percentile line sits at the same value. |
| `xTitle` | `string` | Title of the value (x) axis. |
| `fontSizes` | `{ tick?: number; title?: number; legend?: number }` | Text sizes in px. Defaults 13, 14 and 14. On the ridgeline `legend` sizes the row labels. |
| `showTooltip` | `boolean` | Show the tooltip on hover. Default `true`, except on `DensityAreaChart` (`false`). |
| `uiStyle` | `"dark" \| "light"` | Tooltip theme. Default `dark`. |

#### DensityAreaChart

Overlaid kernel density areas, one per series: a Gaussian estimate with Silverman's bandwidth, scaled so each peak is 100 and cut off below zero. Each area fades from the series colour at the top to almost transparent at the axis, and the legend swatches match. On first render the areas grow up from the baseline.

| Prop | Type | Description |
|---|---|---|
| `yTitle` | `string` | Title of the density axis. Default `Density (%)`; a custom title gets `(%)` added unless it mentions `%`. |
| `legendPosition` | `string` | `"top"`, `"bottom"`, `"left"`, `"right"` or `"none"`. Default `top`. Legend entries cannot be toggled. |

The tooltip, when on, lists each series' density at the hovered x.

#### HistogramChart

Overlaid histograms built on `BarLineChart`: raw values are binned with a shared width, each series is drawn translucent (later series more so) with a thin white edge, and every percentile gets a vertical line. The bin width is `(max - min) / sqrt(n)` of `baseValues` (default: the first series with values), so every series uses the same bins. Bins sit on one grid that starts at the lowest value of any series, so overlaid bars line up.

| Prop | Type | Description |
|---|---|---|
| `baseValues` | `number[]` | Values that set the bin width for all series. |
| `binWidth` | `number` | Overrides the computed bin width. |
| `percent` | `boolean` | Plot each bin as a share of its series (%) instead of a count. Default `false`. |
| `formatBin` | `(centre: number) => string` | Formats the bin labels on the x axis (the bin centres). |
| `yTitle` | `string` | Default `Frequency`, or `% of values` with `percent`. In percent mode a custom title gets `(%)` added unless it mentions `%`. |
| `legendPosition` | `string` | As on `BarLineChart`. |
| `tooltipMode` | `string` | `"point"` shows the hovered bar; `"category"` lists every series in the hovered bin. Default `point`. |
| `edgePadding` | `number` | Space before the first and after the last bin, in bin widths. Default `0.25`; `0` for flush bars. |
| `baselineGap` | `number` | Gap in px between the bars and the x axis. Default `3`; `0` for flush bars. |

A `null`, `undefined`, `NaN` or `Infinity` in a `values` array is ignored, as in the other distribution charts.

#### RidgelineChart

A ridgeline of the same kernel density estimates: one stacked, overlapping density per series on a shared x axis, top to bottom in series order, with the series labels on the left. Each ridge is scaled to its own peak, so there is no y axis and heights are not comparable between rows. Each ridge has a line at its percentile, and a baseline line runs through every row. On first render the ridges grow up from their baselines (not for reduced motion). Hovering a ridge shows its density at that x.

| Prop | Type | Description |
|---|---|---|
| `overlap` | `number` | How far a ridge's peak rises into the row above, as a share of the row spacing. `0` keeps ridges apart. Default `0.6`. |

### DonutChart

`DonutChart` draws a thin ring of slices with the focus entity's name and figure in the middle, and a legend (underneath by default), as in the Velo attribution charts. Hovering a slice or its legend entry fades the others to a dimmed shade (about 150 ms), bolds the legend entry and replaces the centre text with that slice's value; there is no floating tooltip. It fills its container, so give it a parent with a width and height (with the default legend, the ring takes the space above it).

```tsx
import { DonutChart } from "@climateriskcommons/crc-viz/charts";

<div style={{ width: 420, height: 560 }}>
  <DonutChart
    title="Group A"
    titleValue="6%"
    label="FOCUS:"
    slices={[
      { id: "a", label: "Category A", value: 76, color: "#4a18dc" },
      { id: "b", label: "Category B", value: 9, color: "#8ddaf4" },
    ]}
    onSliceClick={(slice) => console.log(slice.id)}
  />
</div>;
```

Slices under `minSharePercent` of the total (default 2%) are too thin to see or point at, so they are merged into one gray "Others" slice, shown on the ring and in the legend (it is hoverable but not clickable).

| Prop | Type | Description |
|---|---|---|
| `slices` | `DonutSlice[]` | The slices (required): `{ id, label, value, color? }`. Without a `color`, slices take the default categorical palette in order. A `value` that is `null`, `undefined` or `NaN` leaves the slice out; with no real value left the ring is grey and the centre reads `noDataLabel`. |
| `noDataLabel` | `string` | Centre text when no slice has a value. Default `No data`. |
| `title` | `string` | Name shown in the centre. Optional. Long names wrap and are cut off with "…" after two lines. |
| `titleValue` | `string` | Figure under the title, e.g. a score. Optional: leave it out when there is nothing to show, and the centre shows just the name (without the trailing colon on hover). With neither `title` nor `titleValue`, the centre is empty until you hover, and the hovered view drops the dashed rule and entity block. |
| `label` | `string` | Optional pill above the title, e.g. `"FOCUS:"` or `"BENCHMARK:"`. |
| `legendPosition` | `string` | `"top"`, `"bottom"`, `"left"` or `"right"`, or `"none"` to hide the legend. Default `bottom`. Left and right lay the legend out as a vertical list. |
| `hoverCaption` | `string` | Line above the hovered slice's name. Default `Attribution from`. |
| `minSharePercent` | `number` | Merge slices below this share of the total (in percent) into "Others". Default `2`; `0` shows every slice. |
| `othersLabel` | `string` | Name of the merged slice. Default `Others`. |
| `unit`, `valueDecimals` | | Shown after a hovered slice's value, and its rounding (down). Defaults `%` and `0`. Non-zero values that round to zero show as `<1%`. |
| `fontSizes` | `object` | Text sizes in px. `legend` (default `14`) stays fixed, so set it from the parent to suit the screen. Centre text scales with the ring until you set its size: `label` (pill), `title`, `titleValue` (default view, 14 / 14 / 44) and `hoverValue`, `hoverCaption`, `hoverName`, `hoverTitle`, `hoverTitleValue` (hovered view, 44 / 14 / 14 / 14 / 24). A size you set is used as is, so keep it small enough to fit inside the ring. |
| `legendSwatchSize` | `number` | Side of the legend's colour squares in px. Default: 6/7 of the legend font size (`12` at the default `14`), so it follows `fontSizes.legend`. |
| `cornerRadius` | `number` | Rounding of each slice's corners in px; `0` for square corners. Default `3`. |
| `sliceGap` | `number` | White gap between slices, in px. Default `2`. |
| `legendGap` | `number` | Space between the ring and the legend, in px. Default `24`. |
| `animate`, `animationDuration` | `boolean`, `number` | `animate` sweeps the ring in on first render (hovering never replays it). The short hover fade is separate from this and not affected by `animationDuration`. Both are skipped for reduced motion. Default `false`. `animationDuration` is in ms, default `800`. |
| `onSliceClick` | `(slice: DonutSlice & { value: number }) => void` | Called when a slice or its legend entry is clicked. Slices without a value are not drawn, so `value` is always a number here. |

### SpeedometerChart

`SpeedometerChart` is the half-circle gauge of the Velo summary page: ten coloured segments from low (green) to high (red), a black needle for the focus entity and, optionally, a teal one for a benchmark, with each entity's pill, name and score underneath. Hovering a needle shows a tooltip in the same look as the other charts' (the entity's name, and its score next to a swatch in the colour of the gauge segment it falls in) and dims the other needle; hovering an entity's name does the same, outlines its pill in the needle's colour, fades the other entity's text to match, and opens its panel if it has one (the panel scales down with the chart and stays inside it; a click opens it too; it closes on Escape, a click outside, or when the pointer leaves). An entity with a panel skips the pill outline and the fade, so nothing shows from underneath the panel; its needle still reacts. It fills the width of its parent and the height follows. Text, needle and spacing sizes follow the chart's own width, not the window's, so it adapts to whatever container it is put in, from 300px up (a 320px phone with 10px of padding each side); on charts 700px wide and more the text under the gauge and the hover panels grow with the gauge (up to 1.5 times at 1100px). To limit how large it gets on a wide screen, limit its container.

```tsx
import { SpeedometerChart } from "@climateriskcommons/crc-viz/charts";

<div style={{ width: 720 }}>
  <SpeedometerChart
    focus={{ label: "Focus", description: "Group A", value: 42, tooltip: { label: "Risk score" } }}
    benchmark={{ label: "Benchmark", description: "Group B", value: 67 }}
    middleLabel="2050 HORIZON"
  />
</div>;
```

An entity is `{ label?, description?, value, tooltip?, analysis?, popover?, needleHref? }`. `tooltip` is optional: the needle tooltip is built from the entity, with the name (`description`, else `label`) as its heading and the score as its figure (whole numbers, rounded down; under 1 reads "< 1%", as under the gauge). Set `{ title?, label?, value? }` to change what it says, e.g. a different metric's score, or `false` for no tooltip on that needle. `value` is a percentage from 0 to 100. A value above 0 and under 1 reads "< 1%" and still draws a needle, as in Velo; text such as `"No Data"` is shown as it is, with no needle and no hover panel; `null` reads "No Data".

| Prop | Type | Description |
|---|---|---|
| `focus` | `SpeedometerEntity` | The first entity (required), with the black needle. |
| `benchmark` | `SpeedometerEntity \| null` | A second entity, with the teal needle. Without one, the gauge has a single needle and `middleLabel` moves above the focus entity. |
| `middleLabel` | `ReactNode` | Text between the two entities, e.g. `"2050 HORIZON"`. |
| `segmentColors` | `string[]` | The ten segment colours, low to high. Default: the green to red risk ramp. `CLIMATE_RISK_COLOURS` (the default) and `IMPACT_CLIMATE_RISK_COLOURS`, the pale to dark red ramp used for impact scores, are exported (see [Colours](#colours)). |
| `segmentValueFormatter` | `(value: string) => string \| number` | Text of each tick label. Default `"0%"` to `"100%"`. |
| `focusNeedleColor`, `benchmarkNeedleColor` | `string` | Needle colours. Defaults black and `#00ABCD`. |
| `showTooltip` | `boolean` | Show a tooltip over each needle. Default `true`. |
| `uiStyle` | `"dark" \| "light"` | Tooltip theme, as on the map tooltip and the other charts. Default `dark`. |
| `showPill`, `showTitle`, `showValue`, `showMiddleLabel` | `boolean` | Choose what is shown under the gauge: the pill ("Focus", "Benchmark"), each entity's name, its score and the middle text. Each default `true`; with all four off only the gauge is drawn. With one needle the pill gives way to `middleLabel` when there is one. |
| `showPopover` | `boolean` | Switch the hover panels off for both entities. Default `true`, but a panel only exists for an entity that has `analysis` or `popover`. Turn it off and the name and score stay put; hovering a name still brings its needle forward, with the pill outline and fade. |
| `animationMs` | `number` | Needle sweep in ms; `0` jumps. Default `500`. |
| `fitHeight` | `boolean` | Also shrink the chart to fit the height of its container, not only the width. The text under the gauge and the hover panels get the size that suits the smaller gauge, so the whole chart shrinks together, but text is never scaled down below its smallest size. Needs a container with a height of its own (fixed, or `100%` of a parent that has one). The gauge does not shrink below 300px wide; a container smaller than that clips it. Default `false`. |
| `tickFontSize` | `string` | Tick label size, e.g. `"14px"`. Default follows the chart's width, 10px to 20px. |
| `ariaLabel` | `string` | Text alternative of the gauge for screen readers. Default: the name and score of each entity, e.g. `Speedometer. Focus Acme: 62%. Benchmark Peers: 48%.` |

`analysis` turns on Velo's hover panel: `{ hrefs: { table?, distribution?, attribution? }, onSelect? }` shows the table, bar-chart and donut icons, which grow and darken on hover, with a caption ("Choose Analysis", then "Table View" and so on) naming the one under the cursor. An icon with no href is left out. A router app passes `onSelect` to navigate itself (the link is then not followed); otherwise the links work as plain anchors. `popover` replaces that panel with your own content. The chart has no router or app state of its own. The gauge is derived from [react-d3-speedometer](https://github.com/palerdot/react-d3-speedometer) (MIT; licence in `src/charts/speedometer-chart/gauge/`).

## Colours

The colour ramps the library uses are exported from both `/charts` and `/maps` (the same arrays from either), so your own charts and UI can match them:

| Export | Colours | Use |
|---|---|---|
| `CLIMATE_RISK_COLOURS` | 10, green to red | Risk scores and values. The speedometer's default `segmentColors`, and the map's default for risk values. |
| `IMPACT_CLIMATE_RISK_COLOURS` | 10, pale to dark red | Impact scores and values. |
| `HAZARD_COLOURS` | 5 ramps of 7, light to dark | The map's ramp for a hazard: `default` (blue), `wind`, `frostFreezeThaw`, `cyclone` and `heatFire`. The `HazardColourName` type is the union of these keys. |

```ts
import { CLIMATE_RISK_COLOURS, HAZARD_COLOURS } from "@climateriskcommons/crc-viz/charts";

<SpeedometerChart segmentColors={[...HAZARD_COLOURS.heatFire]} ... />
```

The arrays are read-only; copy one (`[...HAZARD_COLOURS.wind]`) to pass it as `segmentColors` or a layer's `colorScheme`. Which hazard uses which ramp is not exported.

## Versioning

The package follows [semantic versioning](https://semver.org). The public API is what `@climateriskcommons/crc-viz/maps` and `/charts` export: the components (`CRCMap`, `CRCMapView`, `ConfigControl`, `useCRCMapState` and the charts), the types of their props, and the two risk colour ramps. Anything else in the repository, including files under `src/`, is internal and can change in any release.

**A major version** is needed for:
- removing or renaming an export, a prop, a prop's accepted value or a field of an exported type;
- making an optional prop required, or narrowing a type a prop accepts;
- changing a default so that existing code draws something different (a colour, a size, a tooltip, a sort order, which data is shown);
- raising a peer dependency range (`react`, `react-dom`) or dropping support for a React version or a browser listed under Supported environments;
- changing the shape of a callback's argument.

**A minor version** is for new components, props, exports or accepted values, and for a new optional behaviour that is off by default.

**A patch version** is for bug fixes, performance work and visual corrections that make a component match what its documentation already says, and for changes to internals.

A prop is marked deprecated, in this README and in its type's doc comment, for at least one minor version before a major version removes it. Each release lists its breaking changes first in the CHANGELOG.

## Supported environments

- **Browsers.** Current Chrome, Edge, Firefox and Safari. The minimum is set by the donut chart's container query units (`cqmin`): Chrome and Edge 105, Safari 16, Firefox 110. The map also needs WebGL 2, which MapLibre GL requires.
- **React.** 18 and 19 (`peerDependencies`). The tests and Storybook run on React 19.
- **Module format.** ES modules only; there is no CommonJS build. Bundle it with Vite, webpack 5 or similar. The map needs its worker URL set once (see [The MapLibre worker](#the-maplibre-worker)); the charts need nothing. All dependencies are external, so your app installs them.
- **Server rendering.** Every chart and the map render to a string without a DOM (they are tested that way), and draw on the client. Use `typeof window` checks around anything you add that reads the DOM.
- **Node.** Only needed to develop the package, not to use it: `.nvmrc` pins 24, which CI uses, and the test runner needs 22.12 or newer. There is no `engines` field, so installing the package never fails on the Node version.

## Development

```bash
npm install
npm run storybook
```

Storybook runs at http://localhost:6006.

`npm test` runs the unit tests and `npm run typecheck` the type check. `npm run check:package -- 18` (or `19`) packs the package, installs it into a throwaway Vite and Tailwind app with that React version, builds the app, starts Vite's dev server, server-renders it, and also builds the map with webpack 5, the way a user receives it. CI runs it for both.

Chromatic publishes the Storybook on pull requests and on `main`, and comments the preview URL on the pull request. Add `CHROMATIC_PROJECT_TOKEN` as a repository secret before the workflow can publish.

## Release

Utilize the following steps in conjunction with the release GitHub Actions workflows to make releases. Since this repository is a single package, commands are run at the root without workspace flags.

- Run the [`npm --no-git-tag-version version <patch|minor|major>` command](https://docs.npmjs.com/cli/v8/commands/npm-version). Examples (suppose the current version is `0.0.0`):
    - For a patch pre-release, running `npm --no-git-tag-version version prepatch --preid alpha` updates the version in `package.json` to `0.0.1-alpha.0`.
    - For a stable patch release, running `npm --no-git-tag-version version patch` updates the version in `package.json` to `0.0.1`.
    - Note: run the command with `--no-git-tag-version` to avoid creating a local git tag.
    - Note: for minor and major, the corresponding pre-release subcommands are `preminor` and `premajor`.
- Commit the version change with a message `version: bump to <new version>` or simply `version: <new version>`.
- `git push` to persist the version change commit to its PR branch.
- After the PR branch is merged to `main`, use GitHub Release from the remote repository to cut a release along with creating a git tag with the naming convention `v<new version>` (e.g. `v0.0.1` or `v0.0.1-alpha.0`).
- Pushing the tag runs the [Release workflow](.github/workflows/release.yml), which publishes to npm using [trusted publishing](https://docs.npmjs.com/trusted-publishers) (no token). Pre-release versions are published under their own dist-tag (`0.0.1-alpha.0` goes to `alpha`), stable versions to `latest`. The tag must match the `package.json` version.
