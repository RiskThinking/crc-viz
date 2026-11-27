# crc-viz

A shared library of reusable data visualization components for Risk Thinking AI products.

Components are grouped by type, and consumers import only what they use, so unused code stays out of their bundles. Maps and charts are available today.

## Maps

```bash
npm install @climateriskcommons/crc-viz
```

`react` and `react-dom` (18 or 19) are peer dependencies. The map is built for a Vite app that uses Tailwind CSS v4: it loads the MapLibre worker with Vite's `?worker&url` import, and its markup uses Tailwind classes. Add the tokens and tell Tailwind to scan the package in your main stylesheet:

```css
@import "tailwindcss";
@import "@climateriskcommons/crc-viz/maps/tailwind-tokens.css";
@source "../node_modules/@climateriskcommons/crc-viz/dist";
```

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
| `source` | `string \| File \| object` | required | The data to plot. A `.pmtiles` archive (https URL, `pmtiles://` URL, `File` or blob URL), a GeoJSON or JSON file (URL or `File`), or an already-parsed GeoJSON object or array of records. JSON records without geometry are placed by an H3 index field (`h3`, `hex_id`, ...) or by `lat` / `lon` fields. |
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
| `unit` | `string` | Shown after the value in the tooltip. |
| `valueDecimals` | `number` | Round tooltip values down to this many decimals (0 = whole number). |
| `markers` | `{ x: number; label: string }[]` | Vertical reference lines at the given x values. |
| `fontSizes` | `{ tick?: number; title?: number; legend?: number }` | Text sizes in px. Defaults 13, 14 and 14. |
| `legendPosition` | `string` | `"top"`, `"bottom"`, `"left"` or `"right"`, or `"none"` to hide the legend. Default `top`. |
| `uiStyle` | `"dark" \| "light"` | Tooltip theme, as on the map tooltip. Default `dark`. |
| `tooltipMode` | `string` | `"point"` shows only the hovered dot; `"x"` shows every series' value at the hovered x. Default `point`. |
| `colorScheme` | `string \| string[]` | Colours for series that set no `color`: a colour scheme id (e.g. `softBlue`) or a list of colours, spread along the ramp in series order. Without it, up to three series use the `softBlue` ramp and four or more use the default categorical palette. |

#### CurveSeries

| Field | Type | Description |
|---|---|---|
| `id`, `label` | `string` | Series key and legend label. |
| `points` | `{ x: number; y: number }[]` | The line's points. |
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
| `bars` | `BarSeries[]` | Bar series (required): `{ id, label, values, color?, opacity? }`. `values` has one entry per category; `null` leaves a gap. `color` is one colour or an array with one colour per category; `opacity` (0 to 1) makes the bars translucent. |
| `lines` | `LineSeries[]` | Lines drawn over the bars: `{ id, label, values, color?, dashed?, stepped?, fill? }`. `stepped` draws a step outline on the bar edges (a histogram outline, e.g. a benchmark); `fill` tints the area under the line. |
| `orientation` | `"vertical" \| "horizontal"` | Categories on the x axis (default) or the y axis. |
| `stacked` | `boolean` | Stack the bar series within each category instead of placing them side by side. Lines are never stacked. Default `false`. |
| `barWidth` | `number` | Share of each category's width taken by the bars, from 0 to 1. Several bar series split it between them. Default `0.8`. |
| `edgePadding` | `number` | Empty space before the first and after the last category, in category widths, so bars do not touch the axes. `0` turns it off. Default `0.25`. |
| `baselineGap` | `number` | Gap in px between the bars and the category axis, the same in both orientations. Zero stays on its gridline. Ignored when data goes below zero. `0` turns it off. Default `3`. The gridline at zero is not drawn. |
| `tooltipMode` | `string` | `"point"` shows only the hovered bar or line point; `"category"` shows every series at the hovered category, including stepped lines, which have no points to hover. Default `point`. |
| `showXTicks`, `showYTicks` | `boolean` | Show the tick marks beside the x or y axis labels. Default `false` for both. |
| `categoryTitle`, `valueTitle` | `string` | Axis titles. |
| `valueTickSuffix` | `string` | Appended to value-axis tick labels, e.g. `"%"`. |
| `unit`, `valueDecimals` | | Tooltip unit and rounding, as on `CurveChart`. |
| `fontSizes`, `legendPosition`, `uiStyle` | | As on `CurveChart`. |
| `colorScheme` | `string \| string[]` | Colours for bar series without a `color`, as on `CurveChart`. Lines without a `color` use the default palette after its first entry. |
| `onCategoryClick` | `(index: number, category: string) => void` | Called when a bar or line point is clicked. |

### DonutChart

`DonutChart` draws a thin ring of slices with the focus entity's name and figure in the middle, and a legend (underneath by default), as in the Velo attribution charts. Hovering a slice or its legend entry fades the others to a dimmed shade (about 150 ms), bolds the legend entry and replaces the centre text with that slice's value; there is no floating tooltip. It fills its container, so give it a parent with a width and height (with the default legend, the ring takes the space above it).

```tsx
import { DonutChart } from "@climateriskcommons/crc-viz/charts";

<div style={{ width: 420, height: 560 }}>
  <DonutChart
    title="Entity Name"
    titleValue="6%"
    label="FOCUS:"
    slices={[
      { id: "us", label: "United States", value: 76, color: "#4a18dc" },
      { id: "ca", label: "Canada", value: 9, color: "#8ddaf4" },
    ]}
    onSliceClick={(slice) => console.log(slice.id)}
  />
</div>;
```

Slices under `minSharePercent` of the total (default 2%) are too thin to see or point at, so they are merged into one gray "Others" slice, shown on the ring and in the legend (it is hoverable but not clickable).

| Prop | Type | Description |
|---|---|---|
| `slices` | `DonutSlice[]` | The slices (required): `{ id, label, value, color? }`. Without a `color`, slices take the default categorical palette in order. |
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
| `onSliceClick` | `(slice: DonutSlice) => void` | Called when a slice or its legend entry is clicked. |

## Development

```bash
npm install
npm run storybook
```

Storybook runs at http://localhost:6006.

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


