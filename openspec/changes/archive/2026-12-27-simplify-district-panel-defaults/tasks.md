# Tasks

## 1. PVI as a label

- [x] 1.1 Remove the parenthesized decimal after the PVI label in `DistrictOverview.svelte`, `MunicipalityOverview.svelte`, and `PrecinctDetails.svelte`, and delete `formatPviValue` from `src/lib/format.ts`. Verify that `npm run check` passes and that Tenth Suffolk, Boston, and a Boston precinct each show only a label such as "D+25".

## 2. Default view

- [x] 2.1 In `src/lib/state/view.ts`, set `DEFAULT_VIEW` to no overlays and map colors, and make `normalize` fall back to `DEFAULT_VIEW.shading`. Update `src/lib/state/view.test.ts` (round-trip, explicit overlay, party and `none` fallbacks, base-equals-overlay history case). Verify with `npm test`, and in the browser that a fresh load reads "State Representative", "Map colors", and "Overlays (0)".

## 3. Overview, Elections, and PVI history

- [x] 3.1 Add an Elections section after Summary in `DistrictOverview.svelte` that renders `DistrictElections`, and remove the PVI history table from it. Update the load-failure test in `src/App.test.ts` to find the Elections heading on the Overview instead of clicking an Elections tab. Verify with `npm test`.
- [x] 3.2 Add `src/lib/panel/DistrictPviHistory.svelte` with the year, PVI label, and boundaries columns, and wire tabs in `DistrictDetails.svelte` as Overview, PVI history (`pvi`), Demographics, Municipalities, Overlaps, with no Elections tab. Verify in the browser that Tenth Suffolk's PVI history tab lists 2008 to 2024 with no decimal values.
- [x] 3.3 Drop `tab="elections"` from the "Election history" link in `MunicipalityVoting.svelte` so it opens the district's Overview. Verify by following the link from Boston's Voting tab.

## 4. Municipalities tab

- [x] 4.1 Rename `DistrictPlaces.svelte` to `DistrictMunicipalities.svelte` and the tab to "Municipalities" (`municipalities`); render one table with Municipality, Of district, Of town ("All" for whole towns), and Precincts, under a single caption. Update the tab id in `src/lib/state/view.test.ts`. Verify with `npm test` and in the browser that 10th Suffolk shows Boston and Brookline rows with their shares and precinct links, and that the table fits a 375 px panel without sideways scrolling.

## 5. Integration

- [x] 5.1 Run `npm test`, `npm run check`, and `npm run build`, and confirm all pass.

## Workflow follow-up

- Archive this change with `openspec archive simplify-district-panel-defaults` so the deltas sync into `openspec/specs/`.
