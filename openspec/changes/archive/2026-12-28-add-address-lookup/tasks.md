# Tasks

## 1. Geocoder client

- [x] 1.1 Compare `MASSGIS_COMPOSITE_PRO` and `ONLYPOINTS_SUGGEST_PRO` `suggest` output for about a dozen sample addresses (Boston units, a rural route, a hyphenated house number, a Dorchester/Boston neighborhood name) and record the choice in design.md Decision 1; verify the chosen service returns `Access-Control-Allow-Origin` for both the Pages origin and `http://localhost:5173`
- [x] 1.2 Add `src/lib/geocode.ts` with the service URL constant, `looksLikeAddress(query)` (house number, not an ordinal, three or more street letters), `cleanSuggestion(text)` (drop unit segments, title case, `Street, Town, MA ZIP`), `suggest(text, signal)` (de-duplicated by cleaned text, at most five), and `findAddress({ text, magicKey }, signal)` returning `{ address, lng, lat, score }` or null, with an 8 s timeout and a typed error for network or HTTP failures; add `geocode.test.ts` with a fake fetch covering "1st suffolk", "12 ma", "1 ashburton pl", unit de-duplication, an empty candidate list, a score below 80, an HTTP 500, and a timeout; verify `npm test` passes
- [x] 1.3 Add a live test of the chosen service (suggest returns a Boston result for "1 ashburton pl" and the CORS header is present), skipped unless an environment variable such as `LIVE_GEOCODER=1` is set, in the style of `pipeline/tests/test_live_*.py`; verify it passes when enabled and is skipped by `npm test`

## 2. Locating a point in the layers

- [x] 2.1 Add `src/lib/data/locate.ts` with `locate(geometry, lng, lat)` returning the containing town and the containing district for each office (or null for a point in no town), using cached per-feature bounding boxes before `pointInGeometry`, plus `locatePrecinct(features, lng, lat)`; add `locate.test.ts` against the fixture topology (a point inside each fixture district, a point in a hole, a point outside every town); verify `npm test` passes
- [x] 2.2 Add `nearBoundary(feature, lng, lat, meters)` using an equirectangular distance to ring segments, and have `locate` report which layers are within 75 m; add tests for a point 30 m and 200 m from a fixture edge; verify `npm test` passes

## 3. View state: the pin in the URL

- [x] 3.1 Add `at: [lat, lng] | null` to `ViewState` and `DEFAULT_VIEW` in `state/view.ts`; parse `at=<lat>,<lng>` (rejecting non-numbers and points outside lat 41-43.5, lng -73.6 to -69.8) and serialize with five decimals; include `at` in `sameView`; add `view.test.ts` cases for round trip, rounding, `at=91,-71`, `at=boston`, and default omission; verify `npm test` passes
- [x] 3.2 Add `ViewStore.locate(point)` (sets `at`, clears `selected`, pushes) and `ViewStore.clearPin()` (pushes `at: null`), keep `at` across `select()`, and confirm `reset()` clears it; add store tests that Back after locating restores the previous selection, Escape (`select(null)`) keeps the pin, and the title reset clears it; verify `npm test` passes
- [x] 3.3 Add to `AppState` the located address text keyed by its point, a `locateAddress(result)` action that runs `locate`, rejects points in no town with a message, stores the text, and calls `view.locate`, and a `pinFit` request counter for the map; ensure `precinctShapes` and `precinctRows` load when `at` is set; verify with an `app.test.ts` case and `npm test`

## 4. Search box: address suggestions

- [x] 4.1 Extend `SearchResult` handling in `Search.svelte` with an "Addresses" group: debounce 300 ms, abort the previous request, show a loading row, no-match and unavailable messages, and include address options in the arrow-key order and the live-region count; update the placeholder and label to mention addresses; add `Search.test.ts` cases with a fake geocoder for: no request for "Eldridge", grouped results after a delay, arrow keys reaching an address, Enter before suggestions arrive locating the typed text, and the unavailable message with name results still choosable; verify `npm test` passes
- [x] 4.2 Wire `Atlas.svelte` so choosing an address calls `app.locateAddress`; verify in the running app that "1 ashburton pl" shows Boston suggestions and choosing one pins the State House

## 5. Map pin and address panel

- [x] 5.1 In `MapView.svelte`, draw the pin as a CSS-styled `divIcon` marker in a pane above the selection outline, titled with the address or "Pinned location", and fit to zoom 16 on a new pin and on first load with `at` and no selection; verify `npm run check` passes and, in the running app, the pin sits above outlines at every base layer and overlay
- [x] 5.2 Add `panel/LocationDetails.svelte`: heading with the address (or "Pinned location in <town>" after a reload), a clear button, rows for the town, ward and precinct (with loading state), and the four districts with incumbent and party using `FeatureButton` and table hover highlighting, and the near-boundary note naming the layers with a link to the Secretary of the Commonwealth's voter lookup (confirm the current URL first); show it from `Panel.svelte` when `at` is set and nothing is selected, and add a "Back to address" link above the details header when both are set; add `App.test.ts` cases for the panel contents on fixture data, choosing a district row, the back link, and the clear button; verify `npm test` passes
- [x] 5.3 Show the not-in-Massachusetts message for a URL `at` point outside every town, reusing the not-found message style; add an `App.test.ts` case; verify `npm test` passes

## 6. Sources and docs

- [x] 6.1 Credit the MassGIS geocoding service in `components/Sources.svelte`, saying that address text is sent to it; update `Sources.test.ts`; verify `npm test` passes
- [x] 6.2 Add address lookup to the README's use cases and note the external geocoder dependency under Architecture; verify the README renders correctly on GitHub

## 7. Integration

- [x] 7.1 Run `npm run check` and `npm run build`, then in the running app walk each scenario in this change's specs (suggestions, ordinal not an address, unit de-duplication, keyboard choice, Enter before suggestions, pin and zoom, panel rows, precinct loading, near-boundary note on a known border address, clear and Back, Escape with a district selected, shared `at` link, invalid `at`, title reset, geocoder blocked in devtools) at desktop width and at 375 px, and confirm with the network panel that no geocoder request is made for name searches
