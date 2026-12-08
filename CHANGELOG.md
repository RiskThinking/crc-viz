# Changelog

All notable changes to `@climateriskcommons/crc-viz` are listed here, newest first. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). While the version is below 1.0, a minor version can add features and change behaviour; a patch version only fixes bugs.

Releases before 0.5.0 are listed on the [GitHub Releases](https://github.com/RiskThinking/crc-viz/releases) page.

## [Unreleased]

## [0.6.0-alpha.1] - 2026-12-08

### Changed

- Map settings on the dark base map: selected options (fill and stroke buttons, base map tile, open layer, open dropdowns) use a lighter blue (`--color-indicators-active-dark`) so the outline and fill show against the dark panel. The light panel is unchanged.

### Fixed

- `SpeedometerChart`: a hover panel that is open while the chart is resized stays centred on its block and inside the chart.
- `SpeedometerChart`: the outline of a hovered pill takes the needle's colour (`focusNeedleColor`, `benchmarkNeedleColor`), and the text follows when a custom colour is set.

## [0.6.0-alpha.0] - 2026-12-07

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

[0.6.0-alpha.1]: https://github.com/RiskThinking/crc-viz/releases/tag/v0.6.0-alpha.1
[0.6.0-alpha.0]: https://github.com/RiskThinking/crc-viz/releases/tag/v0.6.0-alpha.0
[0.5.0]: https://github.com/RiskThinking/crc-viz/releases/tag/v0.5.0
