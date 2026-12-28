# Tasks

## 1. Former members in the data

- [x] 1.1 Add a `former_members(records, incumbent_name)` helper to `pipeline/src/mapoli_data/politics.py` that groups winning records by exact winner name, drops the incumbent, and returns `{name, party_code, first_won, last_won, current_boundaries}` newest `last_won` first; add `test_politics.py` cases for an incumbent with earlier wins, two separate stints by one person, and a win under current boundaries; verify `uv run pytest tests/test_politics.py` passes in `pipeline/`
- [x] 1.2 Write `former_members` on every district in `build.py`, add the field (required array) to `contract/atlas-data.schema.json` (no schema version bump, since the contract raises it only for removals and renames), and update `src/test/fixtures.ts`; verify `uv run pytest` passes in `pipeline/` and `npm run types` regenerates `src/lib/data/types.ts` with `FormerMember`
- [x] 1.3 Rebuild the data locally and verify `public/data/districts.json` lists James B. Eldridge under `state-rep/thirty-seventh-middlesex` with first and last wins in 2002 and 2006 and `current_boundaries: false`, and that no district lists its incumbent as a former member

## 2. Search: former members

- [x] 2.1 Add the `"former"` result kind to `src/lib/search.ts`, indexing each district's former members after the incumbent entries, with detail like "Former State Representative, 37th Middlesex, won 2002-2006, earlier boundaries" (no boundaries note when `current_boundaries` is true, a single year when first and last match); add `search.test.ts` cases that "eldridge" returns the Senate seat before the 37th Middlesex and that choosing the former entry yields the district id; verify `npm test` passes

## 3. Search: districts that contain a fully named town

- [x] 3.1 In `buildIndex`, precompute each town's containing districts from `atlas.overlaps(townId, office)` in `OFFICE_IDS` order as `"contains"` entries with detail "<Office>, <incumbent>, all of <Town>" or "part of <Town>"; in `search()`, after applying the limit to direct matches, append them for each rank-0 town result, skipping ids already listed; add `search.test.ts` cases for an exact town name, a partial name that adds nothing, and a district matched both ways appearing once; verify `npm test` passes
- [x] 3.2 In `Search.svelte`, key results by kind, id, and label, and scroll the active option into view on arrow keys; add a `Search.test.ts` case that arrowing past the visible options keeps the active option in view and Enter chooses a containing district; verify `npm test` passes and, in the running app, "Watertown" and "Boston" show their districts and scroll

## 4. Fitting the whole state

- [x] 4.1 Add `stateFit` and `requestStateFit()` to `AppState`, move the startup fit in `MapView.svelte` into a `fitState(animate)` helper, and add an effect on `app.stateFit` that calls it; verify `npm run check` passes and the startup view is unchanged in the running app
- [x] 4.2 Add a reset view Leaflet control at `topleft` below the zoom buttons: a `<button type="button" aria-label="Show all of Massachusetts">` that calls `app.requestStateFit()` and does not propagate clicks to the map; add an `App.test.ts` case that pressing it leaves the selection, URL, and history length unchanged; verify in the running app that it zooms out from a selection and works with Enter

## 5. Title restores the default view

- [x] 5.1 Add `ViewStore.reset()` that pushes `DEFAULT_VIEW` only when the fragment differs, and `AppState.resetView()` that calls it, clears `highlight`, and requests a state fit; add `view` or store test cases for a changed view (one push, empty fragment) and an unchanged view (no push); verify `npm test` passes
- [x] 5.2 Make the `<h1>` in `Atlas.svelte` a link to the site root that calls `app.resetView()` on plain clicks and leaves modified clicks to the browser, styled like the current heading; add `App.test.ts` cases that clicking it from a non-default view restores defaults and Back returns to the previous view; verify `npm run check` passes

## 6. Integration

- [x] 6.1 Run `npm run check` and `npm run build`, then in the running app walk each scenario in the change's specs (Eldridge, Watertown, Boston, title from a deep view and from the default view, reset view from a selection, keyboard use of the reset button) at desktop width and at 375 px, and confirm the header and map controls still fit
