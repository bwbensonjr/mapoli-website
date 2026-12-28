# Proposal

## Why

Labels always follow the shaded layer, so there is no way to shade one layer
while reading the names of the other, such as shading precincts by PVI while
seeing which town each sits in. The fill opacity is fixed for each shading,
which suits most views but leaves no room to see more of the basemap or more
of the shading. Vote shares are shown to one decimal place ("100.0%",
"54.3%"), which is more precision than anyone reads and clutters the
election tables.

## What Changes

- Add a "Labels" control next to "Shade" that puts the map labels on the
  shaded layer (the default, today's behavior), the base layer, or the
  overlay. It is disabled when there is no overlay, as Shade is.
- Add a fill opacity slider that sets how see-through the shaded layer's
  fill is. Until the user moves it, each shading keeps its current opacity.
  The legend and the selected feature's lighter fill follow the slider.
- Record both settings in the URL (`labels-on=`, `opacity=`), leaving them
  out at their defaults. Changing them replaces the current history entry.
- Show every candidate's vote share as a whole percentage ("100%", "54%"),
  with "<1%" for nonzero shares that round to 0 and ">99%" for shares below
  100% that round to 100. Population, demographic, and presidential shares
  are unchanged.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-explorer`: labels can be placed on the base layer or the overlay
  instead of always on the shaded layer; fill opacity is adjustable; the
  "geography shows through" guarantee applies at the default opacity; the
  new controls are keyboard accessible.
- `atlas-navigation`: the URL records the label placement and fill opacity,
  and changes to them do not add history entries.
- `district-details`: candidate vote shares are whole percentages wherever
  they appear (election history, latest-election summaries, the office
  table's winner share column).

## Impact

- `src/lib/state/view.ts` and `src/lib/state/store.svelte.ts`: new
  `labelsOn` and `opacity` view fields, parsing, serialization, and setters.
- `src/lib/map/LayerControls.svelte`: Labels select and opacity slider.
- `src/lib/map/MapView.svelte`: labels built from the chosen layer's
  geometry; fill opacity from the view.
- `src/lib/shading.ts` and `src/lib/map/Legend.svelte`: opacity derived from
  the user's setting when set.
- `src/lib/format.ts`: a whole-percentage vote share formatter, used by
  `CandidateCell`, `ElectionSummary`, `DistrictElections`, and the winner
  column of `OfficeTable`.
- Tests in `view.test.ts`, `format.test.ts`, `App.test.ts`.
- No data, pipeline, or contract changes.
