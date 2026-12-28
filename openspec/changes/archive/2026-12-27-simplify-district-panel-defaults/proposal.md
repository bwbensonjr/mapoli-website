# Proposal

## Why

The district panel is wordier and more scattered than it needs to be. The PVI
reads as "D+5 (+4.87)", where the decimal adds nothing a reader uses; a
district's elections sit on their own tab, away from the summary that
describes them; and the Places tab spends a block of prose on each town. The
first view also opens on PVI shading with town outlines, which is busier than
a visitor needs before choosing what to look at.

## What Changes

- Show PVI as its label only ("D+5"), with no parenthesized decimal value, in
  the district, municipality, and precinct details. The district PVI history
  drops its decimal "Value" column.
- Open the atlas on State Representative districts shaded with map colors and
  no overlays. When a URL asks for a shading the base layer does not offer,
  fall back to map colors instead of PVI.
- The district Overview tab shows Elections under Summary. The separate
  Elections tab is removed.
- PVI history moves from the Overview tab to its own "PVI history" tab.
- Rename the district "Places" tab to "Municipalities" and show it as one
  compact table: municipality, its share of the district, the share of the
  municipality in the district ("All" when the whole town is in), and its
  precincts in the district, with a one-line caption.
- **BREAKING** (URLs only): the `tab=elections` and `tab=places` fragments no
  longer name a tab; such links open the Overview. The default view's
  fragment changes, so links that relied on the old defaults implicitly
  (PVI shading, town overlay) now open with map colors and no overlays.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `district-details`: Overview gains the election history under the summary
  and loses the PVI history and decimal value; a new PVI history tab; the
  Places tab becomes the Municipalities table; candidate-name scenarios that
  named the Elections tab move to the Overview.
- `map-explorer`: initial view is map colors with no overlays; shading
  default changes; PVI is shown as a label only; the load-failure scenario
  names the Overview instead of the Elections tab.
- `municipality-details`: the Voting tab's district links open the district's
  Overview, where its election history now is.

## Impact

- Code: `src/lib/state/view.ts` (defaults, shading fallback),
  `src/lib/format.ts` (remove `formatPviValue`),
  `src/lib/panel/DistrictDetails.svelte`, `DistrictOverview.svelte`, new
  `DistrictPviHistory.svelte`, `DistrictPlaces.svelte` renamed to
  `DistrictMunicipalities.svelte`, `MunicipalityOverview.svelte`,
  `MunicipalityVoting.svelte`, `PrecinctDetails.svelte`.
- Tests: `src/lib/state/view.test.ts`, `src/App.test.ts`.
- No data, pipeline, or contract changes.
