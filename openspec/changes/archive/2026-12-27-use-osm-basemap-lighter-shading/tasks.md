# Tasks

## 1. OpenStreetMap basemap

- [x] 1.1 In `src/lib/map/MapView.svelte`, set the tile URL to `https://tile.openstreetmap.org/{z}/{x}/{y}.png`, the attribution to OpenStreetMap contributors (linked to the copyright page), and `maxNativeZoom` to 19; rewrite the comment above the constants to explain the choice and name Esri World Street Map as the fallback. Verify in `npm run dev` that OSM tiles load at zooms 7 through 16 and the attribution shows the OSM credit.
- [x] 1.2 Update the basemap credit in `src/lib/components/Sources.svelte` to OpenStreetMap and its contributors, and update `src/lib/components/Sources.test.ts` to expect the OpenStreetMap link instead of Esri. Verify with `npm test`.
- [x] 1.3 Confirm `index.html` and the deployed headers set no `no-referrer` policy, so tile requests carry a Referer as the OSM tile policy asks. Verify in the browser network panel that tile requests to `tile.openstreetmap.org` send a Referer and return 200.

## 2. Translucent shading shared with the legend

- [x] 2.1 In `src/lib/shading.ts`, add fill opacity constants (PVI and party 0.45, map colors 0.5, selected 0.15) and a function that returns the opacity for a shading; add cases to `src/lib/shading.test.ts` for each shading. Verify with `npm test`.
- [x] 2.2 Use that function for `fillOpacity` in `styleFeature`, including the no-data hatch. Verify in the browser that streets and town names read through State Representative districts shaded by PVI, by party, and with map colors.
- [x] 2.3 Apply the same opacity to the PVI ramp and the swatches in `src/lib/map/Legend.svelte`, leaving text and borders opaque. Verify by eye that a district's shade on the map can be found on the legend ramp, and that `npm run check` passes.
- [x] 2.4 Tune the constants against the spec: with precincts shaded by PVI over Boston, D+15, D+25, and D+35 must look different; with towns in map colors, every palette color must be visible over OSM land and water. Raise a value only as far as needed and record the final values in the `shading.ts` comment.

## 3. Lighter fill for the selected feature

- [x] 3.1 In `styleFeature`, give the base feature whose id is the current selection the selected opacity, and restyle the base layer when the selection changes so the previous selection returns to normal. Verify in the browser: selecting a Senate district lightens only that district; clearing it restores its fill; hovering it and moving away keeps it light.
- [x] 3.2 Verify that selecting a town while State Representative districts are the base layer outlines the town and leaves district shading unchanged, and that switching the base layer while a feature is selected applies the selected fill on the new layer if the feature belongs to it.

## 4. Readability on the new basemap

- [x] 4.1 Check base borders, each overlay (especially the purple State Representative overlay against OSM's purple boundaries), the selection outline, the hover highlight, and the atlas's map labels over OSM statewide, in Boston, and in western Massachusetts. Adjust stroke color or weight, or the label halo, only where one is hard to see, and verify again after each change.
- [x] 4.2 Check whether OSM's colors make PVI hues misleading (parks reading as a different blue, roads tinting red). If they do, add a mild desaturation filter to the tile pane only and verify the data layers are unaffected.
- [x] 4.3 Check a phone-width viewport (375 px) and confirm the attribution does not cover the legend or controls. Run `npm run check` and `npm run build` and confirm both pass.
