# Proposal

## Why

It is hard to tell where a district, town, or precinct actually is on the
ground. The basemap is Esri World Light Gray Canvas, which shows almost no
streets, place names, parks, or water at the zooms people use, and the base
layer fill (opacity 0.72 to 0.78) hides most of what little it does show. The
older mapoli.us maps (`bwbensonjr/mapoli`, `interactive/*.html`) use the
standard OpenStreetMap tiles with a 0.4 fill, and there the neighborhoods,
roads, and landmarks under a selected district are easy to read.

## What Changes

- Replace the Esri World Light Gray Canvas basemap with the standard
  OpenStreetMap tile layer (`https://tile.openstreetmap.org/{z}/{x}/{y}.png`),
  as on mapoli.us, with OpenStreetMap attribution on the map and in Sources.
- Lower the base layer fill opacity so streets, labels, water, and parks show
  through every shading: about 0.45 for PVI and party, about 0.5 for map
  colors (whose palette is already pale). Exact values are settled during
  implementation by checking Boston precincts and statewide districts.
- Lighten the fill of the selected feature further (about 0.15) so the
  geography inside the selection is the clearest on the map; its heavy
  outline still marks it.
- Draw the legend's swatches and PVI ramp at the same opacity over a white
  background, so the legend matches the lighter map.
- Keep base layer borders, overlays, selection outline, and hover highlight
  readable on top of the busier basemap (darker or heavier strokes only if
  checks show they are lost).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-explorer`: adds a requirement that the basemap's streets, place names,
  and water stay readable through the base layer shading, and through the
  selected feature in particular; the legend requirement changes so legend
  colors match the translucent map. (The data sources requirement already
  says "the basemap provider", so crediting OpenStreetMap needs no spec
  change.)

## Impact

- Code: `src/lib/map/MapView.svelte` (tile URL, attribution, max native zoom,
  `styleFeature` fill opacity, selected-feature fill),
  `src/lib/map/Legend.svelte` and `src/lib/shading.ts` (legend at the map's
  opacity), `src/lib/components/Sources.svelte` and its test (basemap credit).
- External requests: tiles now come from `tile.openstreetmap.org` instead of
  `server.arcgisonline.com`. The site is still self-contained apart from
  basemap tiles. Use is subject to the OpenStreetMap Foundation tile usage
  policy (attribution, a valid Referer, light traffic), which this site meets
  today; see design.md for the fallback if that changes.
- No data, pipeline, URL state, or contract changes.
