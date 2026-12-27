# Tasks

## 1. Project scaffolding

- [x] 1.1 Create the `pipeline/` uv project. It targets Python >= 3.12 and contains package `mapoli_data`, the dependencies from design decision 11, and a `mapoli-data` console script whose `build` and `check` subcommands are stubs for now. Verify that `uv run --project pipeline mapoli-data --help` lists both subcommands and that `uv run --project pipeline pytest` runs.
- [x] 1.2 Create the Svelte 5 + Vite + TypeScript app at the repo root with `base: "./"`. Add these packages:
  - leaflet
  - topojson-client
  - vitest
  - @testing-library/svelte
  - svelte-check
  - json-schema-to-typescript
  - mapshaper, pinned as a development dependency

  Verify that `npm run build` writes a `dist/index.html` whose script and style URLs are relative, and that `npx mapshaper -v` prints the pinned version.
- [x] 1.3 Add the npm scripts `dev`, `build`, `check` (svelte-check plus vitest), and `types`. Ignore `public/data/`, `.cache/`, `dist/`, and `node_modules/`. Verify that `npm run check` passes and that `git status` is clean after a build.

## 2. Inputs, identity, and known gaps

- [x] 2.1 Download the inputs listed in the `site-data-pipeline` spec from the published ma-election-db into a run cache. Any non-success status fails with the input's name. Verify with pytest, using a mock HTTP transport, for one success and one 404.
- [x] 2.2 Hash each input by content: the SHA-256 and size of the downloaded bytes. Verify with a pytest case in which the same bytes, served with different ETag and Last-Modified headers, produce the same hash.
- [x] 2.3 Implement the identity normalizer and slug rules from design decision 9. Verify with pytest that:
  - `Norfolk & Middlesex` and `Norfolk and Middlesex` both resolve to `state-senate/norfolk-and-middlesex`
  - `8` and `Eighth` both resolve to `us-house/eighth`
  - the slug `berkshire-hampden-franklin-and-hampshire` is produced
  - the precinct slugs `precinct/boston-6-9` and `precinct/abington-1` are produced
  - an unmappable name raises an error that names the file and the value
- [x] 2.4 Build the current-district registry from the 2021 precinct table. Map every current-cycle input (PVI, demographics, summaries, geometry) through it, and fail on names it does not contain. Verify that the real inputs resolve to 160, 40, 8, and 9 districts with no unmapped names.
- [x] 2.5 Add `pipeline/known_gaps.yaml` with the `boston-6-12a` (`exclude`) and `chelmsford-5a-5b` (`accept`) entries from design decision 8 (`chelmsford-5a-5b` was later removed when ma-election-db fixed the swap). Add a loader that reports gaps that applied, fails on gaps not in the list, and warns on entries that no longer apply. Verify with pytest cases for a listed gap, an unlisted gap, and a stale entry.

## 3. Geography and overlaps

- [x] 3.1 Prepare the precinct pieces with geopandas:
  - attach canonical identifiers and district assignments from the precinct table
  - apply known gaps
  - compute unsimplified areas in EPSG:5070
  - reproject to EPSG:4326

  Verify that the real data yields 2,382 pieces, with Boston 6-12A excluded, and that every piece has a town and four districts.
- [x] 3.2 Run mapshaper to do the following:
  - clean the pieces
  - simplify with `keep-shapes`
  - dissolve the five derived layers from the precinct arcs
  - compute inner label points
  - write `boundaries.topojson` and `precincts.topojson` with the same quantization

  Verify the feature counts (351, 160, 40, 8, 9, and 2,382). Add a test that every boundary vertex in `boundaries.topojson` also appears in `precincts.topojson`.
- [x] 3.3 Implement two checks. The coverage check requires each piece to be in exactly one feature per layer and every town and district to contain at least one piece. The area check compares each district with the official 2021 geometry, with a 1% tolerance, and reports known gaps. Verify with pytest fixtures that a missing assignment and an empty district each fail. Verify that the real data passes, with no district outside the tolerance now that ma-election-db has fixed the Chelmsford 5A/5B swap.
- [x] 3.4 Verify with a test that every label point in both files lies inside its feature, including a concave fixture whose centroid falls outside it.
- [x] 3.5 Compute population-weighted overlaps for the 10 pairs of non-precinct layers. Each overlap records:
  - the number of shared precincts
  - the shared population
  - the shared population as a share of each side
  - whether one feature contains the other, decided from precinct membership

  Fail when a feature's shares do not total 100% within rounding. Verify against a fixture with hand-computed shares, and verify that the real Boston-to-State Rep overlaps list 16 districts.
- [x] 3.6 Tune the simplification to the size budget in the design's Goals: the app plus the startup data at about 750 KB gzipped or less. Record the chosen setting in `pipeline/README.md`. Verify by printing the gzipped size of each output, and confirm the coverage and area checks still pass.

## 4. Politics, demographics, and summaries

- [x] 4.1 Find each current district's incumbent: the winner of the latest general or special election, with party, home town, and election date. Also find each district's latest election. Verify with a fixture where a special election follows a regular one, and verify that all 217 real districts have an incumbent.
- [x] 4.2 Build an election history for each office, newest first. Each election records:
  - its date
  - whether it was a special election
  - whether it used the current boundaries (it is on or after the first regular election after the redistricting year)
  - the winner
  - the Democratic, Republican, and third-party candidates' names, votes, and percentages

  Drop districts that no longer exist. Verify with fixtures, and verify that the real history marks 2022-11-08 and later as current and leaves out U.S. House district 10.
- [x] 4.3 Publish each district's PVI and PVI history exactly as ma-election-db publishes them. Verify that a Senate district has six history years and a Governor's Council district has one.
- [x] 4.4 Port the PVI formula for towns and precincts:
  - two elections' two-party votes combined, minus the national baseline
  - EVEN when below 0.5
  - rounding half up

  Add town presidential history for 2012–2024 and precinct history for 2016–2024. Verify:
  - fixtures with hand-computed values
  - 0.3 gives EVEN
  - a precinct without votes gives "unavailable"
  - recomputed 2024 district PVI matches ma-election-db within 0.05 for all 217 districts
- [x] 4.5 Publish the demographic measures for districts, towns, and precincts. Town areas come from the geometry, and only districts carry a density type. Verify that every real record has every measure or an explicit null, and that every area is positive.
- [x] 4.6 Select each district's summary in force on the run date, with an `--as-of` override, and compute the in-force digest that the check uses. Verify a fixture with 2023-01-04 and 2026-12-18 summaries run on 2026-12-27, and a fixture with a future-dated summary.

## 5. Data contract, validation, and the build and check commands

- [x] 5.1 Define pydantic models for every data file in design decision 4. Export JSON Schema to `contract/`, and generate `src/lib/data/types.ts` with `npm run types`. Verify that regenerating both leaves `git diff` empty.
- [x] 5.2 Implement the validation suite. It covers:
  - every district and town having its required data
  - schema conformance
  - PVI agreement with ma-election-db
  - the coverage and area checks

  It reports every failing record and publishes nothing on failure. Verify with pytest cases for a district without an incumbent, a PVI mismatch, and a schema violation, each leaving the output directory untouched.
- [x] 5.3 Write outputs deterministically: sorted rows and keys, and fixed rounding. Write `manifest.json` last, with:
  - the schema version, build time, and pipeline version
  - input and output hashes
  - the years in use and the latest election date
  - the gaps that applied

  Verify that two builds on the same day produce identical output hashes, apart from the manifest's build time.
- [x] 5.4 Wire up `mapoli-data build --out` and `mapoli-data check --site-url`:
  - Download once per run.
  - Compare input hashes, the in-force summary digest, and the pipeline version.
  - Treat a missing manifest as changed, and list what differs.
  - Report the result in a form CI can read.

  Verify with pytest scenarios for unchanged inputs, one changed input, a first deployment, and a dated summary taking effect.
- [x] 5.5 Document the pipeline in `pipeline/README.md`: its inputs, outputs, and commands, how to work with known gaps, and how to add a redistricting cycle. Verify that the documented commands run as written in a fresh clone.

## 6. App shell and view state

- [x] 6.1 Implement the data loader. It loads the startup files in parallel, caches files loaded on demand, shows errors with a retry, and resolves URLs against the document's base. Verify with Vitest cases for caching and for an error that offers a retry, and confirm that `npm run dev` loads the local `public/data`.
- [x] 6.2 Implement the view-state module and URL fragment handling:
  - Parse and serialize `#/<layer>/<slug>?base=&overlays=&shade=&tab=`, leaving out default values.
  - Use `pushState` for selections and `replaceState` for everything else.
  - Restore the view on `popstate`.

  Verify with Vitest cases for round trips, an unknown identifier, and the history rules in the `atlas-navigation` spec.
- [x] 6.3 Build the page layout: map and panel side by side at 768 px wide and above, stacked below that. Use the ARIA tabs pattern, with keyboard support, for the panel tabs, and add the `noindex` meta tag. Verify with:
  - a component test of tab keyboard behavior
  - a browser check at 1280 px and 375 px wide that nothing scrolls sideways
  - the built `index.html` containing the robots `noindex` meta tag
- [x] 6.4 Add the sources view. It lists ma-election-db, the Census ACS, MassGIS, and the basemap provider, and shows the latest election date and the build date from the manifest. Verify that it shows the values from the local manifest.
- [x] 6.5 Document local development (`mapoli-data build`, `npm run dev`, `npm run check`) in a development section of the README. Verify that the steps work in a fresh clone.

## 7. Map explorer

- [x] 7.1 Render the six layers with Leaflet's canvas renderer from the TopoJSON files:
  - one interactive base layer, plus outline overlays that ignore clicks
  - a default view of State Representative districts shaded by PVI, with the town overlay on
  - the base layer cannot also be chosen as an overlay

  Verify in the browser against the first-visit, adding-an-overlay, and base-layer-as-overlay scenarios in the `map-explorer` spec.
- [x] 7.2 Implement three shading modes and a legend built from the same scales:
  - PVI: diverging, clamped at ±40 (originally ±15; see 15.2), with a no-data style
  - party: offered for district layers only
  - none

  Verify with Vitest cases for the clamp and the no-data class, and confirm in the browser that party shading is not offered for towns.
- [x] 7.3 Implement hover tooltips that show the name, the shading value, and, for districts, the incumbent and party. Implement selection:
  - outline the feature, fit the map to it, and update the panel
  - clear the selection with Escape or the close button
  - keep the selection outline when the base layer changes

  Verify the click-a-town, clear-the-selection, and Boston State Representative scenarios in the browser.
- [x] 7.4 Load precinct shapes only when the precinct layer is first shown or a precinct is selected, with a loading indicator meanwhile. Verify in the browser's network panel that the default view downloads no precinct shapes, and that turning on the precinct overlay shows the indicator.
- [x] 7.5 Place labels from the published label points, avoiding collisions at each zoom level. Verify in the browser that the statewide State Representative view shows only labels that fit, and that more appear when zooming in.

## 8. Search

- [x] 8.1 Build the search index over municipalities, districts, and incumbents, with the normalization (case, punctuation, ordinals) and ranking from design decision 7. Verify with Vitest cases for "bost", "1st suffolk", an incumbent's last name, and text with no match.
- [x] 8.2 Build the search box as an accessible combobox. Arrow keys move through results, Enter chooses, Escape closes, and the result count is announced. Choosing a result selects it without changing the base layer. Verify with a component test of keyboard use, and check the Lowell scenario from the `atlas-navigation` spec in the browser.

## 9. District details and office tables

- [x] 9.1 Build a reusable table component. It sorts by any column in either direction, filters by text, shows the count of matching rows, selects a feature when a row is chosen, and highlights the feature on the map when a row is hovered or focused. Verify with component tests for sorting, filtering, counts, and choosing a row with the keyboard.
- [x] 9.2 Build the district Overview tab:
  - the district's names and office
  - the incumbent, with the date of the election they last won
  - PVI, and PVI history captioned as ma-election-db's series
  - the summary and its date
  - population, area, and counts

  Verify it against Tenth Suffolk in the browser.
- [x] 9.3 Build the Elections tab from the office's history file, which loads on demand:
  - emphasize the winner
  - mark special elections
  - list elections under the current boundaries first, then a note, then the earlier ones
  - leave cells blank for parties with no candidate
  - show an error with a retry if the file fails to load

  Verify in the browser with a district whose elections go back to the 1990s.
- [x] 9.4 Build the Demographics, Places, and Overlaps tabs from district data, precinct rows, and overlaps. Show population shares in both directions, whole or partial towns, and containment. Verify the district-that-splits-a-city and First Middlesex Senate scenarios in the browser.
- [x] 9.5 Build the office-wide table, with political and demographic views. It appears when a district layer is the base layer and nothing is selected. Verify:
  - 160 State Representative rows in district order
  - the PVI sort
  - the match count for a "Suffolk" filter
  - choosing Third Berkshire

## 10. Municipality details and the municipality table

- [x] 10.1 Build the municipality Overview: county, population, area, PVI, and each office's districts with incumbents, party, and either population shares or a whole-town mark. Verify the town-in-one-district-per-office and Boston scenarios in the browser.
- [x] 10.2 Build the Districts, Voting, Demographics, and Precincts tabs. Label legislative results as district-wide and link each one to its district's Elections tab. Hide the ward column for towns without wards. Verify:
  - Boston's 16 State Representative districts, with their precinct lists
  - a town's presidential table for 2012–2024
  - the precinct list of a town without wards
- [x] 10.3 Build the table of all 351 municipalities (name, county, population, PVI, and number of State Representative districts) with the shared table component. Verify that Boston sorts first, with 16, and check the match count for a "Berkshire" filter.

## 11. Precinct details

- [x] 11.1 Build the precinct details view and the precinct-layer prompt. The details view shows:
  - town, ward, and precinct
  - the four districts, with incumbents
  - population
  - presidential results for 2016–2024
  - PVI, or "unavailable"
  - links that select the related features

  Verify Boston Ward 6 Precinct 9 and the prompt shown when precincts are the base layer, in the browser.

## 12. Deployment

- [x] 12.1 Add `.github/workflows/site.yml` as described in design decision 6:
  - triggers: push, a daily schedule, and manual dispatch with a `force` input
  - steps: check, build, tests, contract diff, upload, and deploy
  - pages permissions and a concurrency group

  Verify with `actionlint` that the workflow parses. Check from the job graph that upload and deploy depend on every check step and that the unchanged path skips the upload.
- [x] 12.2 Document the deployment in the README: the Pages source setting, the triggers, how to force a run, and how to read the run log. Verify that the steps match the workflow file.

## 13. Integration checks

- [x] 13.1 Run `mapoli-data build` against the live ma-election-db. Confirm that every check passes, that only the listed `boston-6-12a` gap is reported, and that the startup payload is within the size budget.
- [ ] 13.2 Once Pages is turned on and the first deploy from `main` has run, check every scenario in this change's specs on the live site:
  - at 1280 px and 375 px wide
  - using only the keyboard
  - in the network panel, confirming that nothing is requested from ma-election-db and that every asset loads from under `/mapoli-website/`
- [x] 13.3 Start a manual run without `force`, and confirm that it reports unchanged and does not deploy. Start one with `force`, and confirm that it deploys.

## 14. Map colors and base layer borders

- [x] 14.1 Replace the "none" shading with map colors: compute neighbors from shared TopoJSON arcs, color them greedily from a soft qualitative palette, cache the result per layer, write it to the URL as `shade=colors`, and show a legend note that the colors only separate neighbors. Verify with Vitest cases that neighbors never share a color, that the coloring is the same on every run, and that `shade=none` falls back to PVI, and check State Representative districts, towns, and precincts in the browser.
- [x] 14.2 Draw base layer borders as a dark line whose weight grows with zoom. Verify in the browser that borders between similar PVI shades are easy to see at the statewide view and zoomed in, and that overlays, the selection outline, and the hover highlight still stand out.
- [ ] 14.3 Deploy the change, then run 13.2 and 13.3 against it.

## 15. Candidate names and PVI range

- [x] 15.1 Write candidates and incumbents as "Name (D-Waltham)" everywhere a party is shown next to a name, using ma-election-db's party abbreviations and no party color. Verify with Vitest cases for the abbreviations and the missing-town form, update the search and overview tests, and check the overview and Elections tabs in the browser.
- [x] 15.2 Widen the PVI scale to ±40 with RdBu's 11 classes. Verify with Vitest cases that the clamp is at 40 and that D+15 to D+40 get distinct shades, and check Boston's precincts in the browser.
- [x] 15.3 Fix what the live pass in 13.2 turned up: at 375 px, Boston's presidential table was 6 px wider than the panel, and choosing a row scrolled the panel just far enough to show the new heading, hiding the Close button. Shrink the presidential table's text a little in a narrow panel, and show the panel from its top when the focus moves to the new heading. Verify at 375 px that no town or precinct table overflows, and that Close is visible after choosing a row at 1280 and 375 px.
