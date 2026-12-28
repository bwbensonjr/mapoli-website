# Tasks

## 1. Whole-percentage vote shares

- [x] 1.1 Add `formatVoteShare` to `src/lib/format.ts` (whole percent, "<1%", ">99%", `MISSING` for no value) with cases for 1, 0.543, 0.457, 0.996, 0.004, 0, and null in `format.test.ts`; verify `npm test` passes
- [x] 1.2 Use `formatVoteShare` in `CandidateCell`, `ElectionSummary`, `DistrictElections`, and the winner-share column of `OfficeTable`, leaving its sort key on the raw value and leaving demographic and presidential shares on `formatShare`; update any test that expects "NN.N%" vote shares and verify `npm test` passes and `grep -n formatShare src/lib/components/CandidateCell.svelte src/lib/components/ElectionSummary.svelte src/lib/panel/DistrictElections.svelte` finds nothing

## 2. View state for label placement and opacity

- [x] 2.1 Add `labelsOn: "shaded" | "base" | "overlay"` (default "shaded") and `opacity: number | null` (default null) to `ViewState` and `DEFAULT_VIEW`; in `normalize`, reset `labelsOn` to "shaded" when there is no overlay and snap or drop invalid opacities; verify with new `view.test.ts` cases
- [x] 2.2 Parse and write `labels-on=` and `opacity=` in `parseFragment` and `serializeFragment`: drop defaults and ignore invalid values, so `opacity=72` becomes 70 and `opacity=300` and `labels-on=moon` are dropped; verify with `view.test.ts` round-trip cases, including old URLs with neither parameter
- [x] 2.3 Add a `labeledLayer(state, dismissedFor)` helper and `ViewStore` members `labelsOn`, `labeledLayer`, `opacity`, `setLabelsOn`, and `setOpacity`, which replace the history entry rather than pushing one; verify with `view.test.ts` cases for each label setting during the district auto-switch and after the overlay is removed

## 3. Fill opacity on the map and legend

- [x] 3.1 Extend `fillOpacity` in `src/lib/shading.ts` with the user's opacity (unset keeps today's values; when set, the selected fill is one third of the normal fill) and verify with a new `shading.test.ts` case
- [x] 3.2 Pass `app.view.opacity` through `MapView.styleFeature` and `Legend.svelte`, and restyle the shaded layer when it changes; verify in the running app that moving the slider changes the fills and the legend ramp together and leaves the outlines unchanged

## 4. Labels on the chosen layer

- [x] 4.1 Change the label effect in `MapView.svelte` to build items from `app.view.labeledLayer` and that layer's features from `app.geometry`, waiting for `precinctRows` when precincts are labeled; verify in the running app that labeling the outlined towns over shaded precincts shows town names and that clicks still select precincts

## 5. Controls

- [x] 5.1 Add a "Labels" select to `LayerControls.svelte` after Shade, with "Shaded layer", "<base> (base)", and "<overlay> (overlay)", disabled with no overlay; add `App.test.ts` cases for the disabled state, choosing the overlay, the URL gaining `labels-on=overlay`, and resetting when the overlay is set to "None"
- [x] 5.2 Add a "Fill opacity" range input (10 to 90, step 5) that shows the effective opacity and has `aria-valuetext` like "45%", updating on `input`; add `App.test.ts` cases that it starts at 45 for PVI, writes `opacity=` only after it is moved, and adds no history entries
- [x] 5.3 Check that the control bar still wraps cleanly at 375 px and at desktop widths in the running app, and adjust `.layer-controls` styles if needed

## 6. Integration

- [x] 6.1 Run `npm run check` (svelte-check with warnings as errors, plus vitest) and verify it passes
- [x] 6.2 Walk through the map-explorer and atlas-navigation delta scenarios in the running app (default view unchanged, labels on base and overlay, labels during the district auto-switch, opacity at 10% and 90% with a selection, shared URL restores both settings) and record any gaps

## Workflow follow-up

- Sync the delta specs into `openspec/specs/` and archive the change after review.
