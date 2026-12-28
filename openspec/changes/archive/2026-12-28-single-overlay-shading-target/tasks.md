# Tasks

## 1. View state and URL

- [x] 1.1 In `src/lib/state/view.ts`, replace `overlays` with `overlay: LayerId | null` and add `shadeOn: "base" | "overlay"` and the non-serialized `overlayError`. Parse `overlay=` and `shade-on=`, and set `overlayError` for an unknown layer or the base layer. In `normalize`, force `shadeOn: "base"` with no overlay, and keep `shading` when the base layer or the overlay offers it. Update the header comment. Rewrite the overlay cases in `src/lib/state/view.test.ts`: round-trip with `overlay=` and `shade-on=overlay`, defaults omitted, `overlay=moon` and `overlay=<base>` errors, plural `overlays=` ignored, party shading kept when it is valid for the shaded overlay. Verify with `npm test`.
- [x] 1.2 Add `shadedLayer(state, dismissedFor)` and `effectiveShading` to `view.ts`, with unit tests for each branch: no overlay, `shadeOn` overlay, district selected, district dismissed, town selected, and party falling back to map colors on towns. Verify with `npm test`.
- [x] 1.3 In `src/lib/state/store.svelte.ts`, replace `overlays` and `setOverlay(layer, on)` with `overlay` and `setOverlay(layer | null)`, which clears `overlayError`. Add `setShadeOn`, which records `dismissedFor` when the user picks base during the automatic switch, and add the `shadedLayer`, `outlinedLayer`, `effectiveShading`, and `overlayError` getters. Make `#commit` compare `overlayError`. Update the store tests: base change clears a matching overlay, overlay and shade-on changes replace the history entry, the error clears on `setOverlay(null)`, and the dismissal holds until the selection changes, including by Back. Verify with `npm test`.

## 2. Controls and legend

- [x] 2.1 In `src/lib/map/LayerControls.svelte`, replace the overlays `<details>` menu and its positioning, Escape, and outside-click code with an "Overlay" select ("None" plus every layer except the base layer). Add a "Shade" select with layer-named options bound to `shadedLayer`, disabled with no overlay. Point the Shading select at `shadingsFor(shadedLayer)` and `effectiveShading`. Show a `role="alert"` message while `overlayError` is set. Verify with `npm run check`, and in the browser that a fresh load reads "Overlay: None" with Shade disabled.
- [x] 2.2 In `src/lib/map/Legend.svelte`, read `effectiveShading`. Verify in the browser that the legend changes to map colors when party shading moves to towns.

## 3. Map

- [x] 3.1 In `src/lib/map/MapView.svelte`, rename the `base` pane and renderer to `shaded`, and build the filled, interactive, labeled layer from `shadedLayer`, using `effectiveShading` in `styleFeature`, `fillFor`, and `tooltip`. Draw `outlinedLayer` as the single outline layer with `OVERLAY_STYLES`. Load precinct rows when the shaded layer is precincts. Verify in the browser: with base State Senate and overlay cities and towns, switching Shade swaps which layer is filled, clickable, and labeled.
- [x] 3.2 Verify the automatic switch in the browser. With base State Senate, overlay precincts, and Shade on base, selecting First Middlesex zooms to it and shades its precincts. Escape returns shading to Senate. Selecting Lowell keeps Senate shaded. Picking base during the switch holds until the selection changes. The URL never gains `shade-on` from the switch.

## 4. Integration

- [x] 4.1 Update `src/App.test.ts` for the new controls: Overlay select, Shade select, and the invalid-overlay alert for `#/?overlay=moon`. Run `npm test` and `npm run check`. Check at 375 px wide that the three selects wrap without sideways scrolling.

## Workflow follow-up

- Archive the change and sync its deltas into `openspec/specs/map-explorer` and `openspec/specs/atlas-navigation` after review.
