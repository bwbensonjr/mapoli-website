# Proposal

## Why

mapoli.us answers questions one page at a time. It has 217 district pages and
4 office pages, rendered from R through Quarto. Questions that cross
geographies take several page hops, or have no page at all:

- who represents my town
- which State Rep districts cover Boston
- how a Senate district's towns split across House districts

The city/town page template was never finished, and its generator is a stub.
The R build is also slow to change: freeze fingerprints, pages that must be
re-rendered by hand, and an R environment. That makes it a poor place to try a
different presentation.

ma-election-db now publishes every input the site needs over GitHub Pages:

- the precinct-to-district mapping
- precinct presidential votes
- PVI
- demographics
- district summaries
- election history
- district and precinct geometry

A new site can be built from that published data alone, with no R. This repo's
README sets the goals:

- one page with a map and detail tabs
- six geographies, including all 351 cities and towns
- easy overlays
- mainstream web tools
- GitHub Pages hosting
- a change-driven data pipeline

This change builds the first complete slice of that site. It runs alongside
mapoli.us and does not replace it.

## What Changes

- **Site data pipeline (Python, uv).** The pipeline downloads the published
  ma-election-db files and hashes their contents. If the hashes match the last
  deployed build, it stops. Otherwise it rebuilds the site's data:
  - web geometry for six layers
  - a precinct-based crosswalk between layers
  - PVI for districts, cities/towns, and precincts
  - incumbents and election history since 1990
  - demographics
  - the current district summaries

  Every build runs validation checks and stops with an error if any check
  fails. The pipeline also reconciles district names, which differ across
  source files ("&" vs "and", "1" vs "First").
- **Precinct-based geography.** Each of the 2,383 precinct pieces lies in
  exactly one city or town and one district of each office. Cities/towns,
  State Rep, State Senate, Governor's Council, and U.S. House are all
  dissolved from the precinct layer, so every boundary and overlay lines up.
  Overlap questions become precomputed, population-weighted lookups.
- **Single-page atlas (Svelte, Vite, TypeScript, Leaflet).**
  - The map shows one shaded, clickable base layer (any of the six layers),
    with any other layers drawn as outline overlays.
  - A detail panel has tabs for the selected district, city/town, or
    precinct.
  - An office-wide table compares all districts of an office, in place of the
    current "All Districts" office pages. A similar table lists all 351
    cities and towns.
  - Search finds towns, districts, and legislators by name.
  - The URL holds the whole view, so a view can be shared, reloaded, and
    reached with the back button.
- **GitHub Pages deployment.** A GitHub Actions workflow runs on every push to
  `main`, once a day, and on demand. It runs the pipeline, builds the app, and
  deploys to this repo's GitHub Pages site. Scheduled and on-demand runs stop
  without deploying when the inputs are unchanged. The experimental site is
  kept out of search indexes. mapoli.us and the mapoli repo are not changed.

Not in this change, left for later changes:

- address lookup
- per-district and per-town pages prerendered for search engines and social
  cards
- replacing mapoli.us
- pre-2021 district maps
- primary elections
- town-level results for legislative races, which ma-election-db does not
  publish
- shading the map by demographic measures

## Capabilities

### New Capabilities

- `site-data-pipeline`: Builds the site's data from the published
  ma-election-db. Covers input hashing and skipping unchanged builds,
  reconciling district names, incumbents, election history, PVI,
  demographics, summaries, validation checks, and the published data contract.
- `atlas-geography`: The six map layers derived from precinct pieces. Covers
  how they are simplified while keeping shared borders identical, and the
  population-weighted crosswalk between layers that answers overlap questions.
- `site-deployment`: When and how the site is built and published to GitHub
  Pages. Covers triggers, ending early when inputs are unchanged, and keeping
  the experimental site out of search indexes.
- `map-explorer`: The map and its controls. Covers choosing the base layer and
  overlays, PVI, party, and map-color shading with legends, base layer borders, selecting and highlighting a
  feature, and the map and detail panel layout on desktop and mobile.
- `atlas-navigation`: Finding things and keeping state. Covers name search
  across towns, districts, and legislators, and view state stored in the URL
  for sharing, reloading, and back/forward navigation.
- `district-details`: What the atlas shows for one district (overview,
  election history, demographics, places, overlaps), plus the office-wide
  table comparing all districts of an office.
- `municipality-details`: What the atlas shows for one city or town. Covers
  its legislators in all four offices, how each office's districts divide it,
  its partisan lean and presidential history, demographics, and precincts,
  plus the table of all 351 municipalities.
- `precinct-details`: What the atlas shows for one precinct: its city or town,
  its four districts and their legislators, presidential votes, PVI, and
  population.

### Modified Capabilities

None. This repo has no specs yet.

## Impact

- **New code in this repo:**
  - `pipeline/`: a Python package managed with uv, with pytest tests
  - a Svelte app at the repo root (`package.json`, `src/`)
  - `.github/workflows/`

  Generated data is written to `public/data/` and is not committed.
- **New dependencies:**
  - Python: pandas, geopandas and pyproj, pydantic, httpx, pytest
  - Node: svelte, vite, typescript, leaflet, topojson-client, vitest, and
    mapshaper (a development dependency, used only for geometry)
- **Upstream:** The site reads ma-election-db's published files over HTTPS and
  changes nothing there. The pipeline works around these data gaps and
  reports them instead of fixing them upstream:
  - Boston Ward 6 Precinct 12A has geometry but no population and no row in
    the precinct-to-district table, and it lies outside every official
    district. It is probably harbor water.
  - Chelmsford precincts 5A and 5B had swapped shapes, which changed the
    area of Second and Sixteenth Middlesex by about 1.4 square miles.
    ma-election-db corrected them on 2026-12-27, so the pipeline no longer
    lists this gap.
  - State Senate names use "&" in some files and "and" in others.
  - U.S. House districts appear as "1" in some files and "First" in others.
  - City/town demographics have no area and no density type.
  - The district PVI file's 2008-2020 State Rep and Senate values describe
    the pre-2021 districts. Its State Rep names with two-digit ordinals were
    also garbled before 2024 ("1Eighth Essex" for Eighteenth Essex), until
    ma-election-db fixed them on 2026-12-27.
- **Repository settings:** GitHub Pages must be turned on with GitHub Actions
  as its source. It is off today.
- **mapoli.us:** Unaffected. District identifiers reuse its URL slugs (for
  example `state-senate/berkshire-hampden-franklin-and-hampshire`), so old
  links can be mapped to the new site later.
