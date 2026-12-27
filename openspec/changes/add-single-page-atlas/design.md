# Design

## Context

See proposal.md for motivation. The repo has only a README and the OpenSpec
setup, so everything here is new. These facts about the inputs shape the
approach.

**ma-election-db's published site**

- It serves every input over HTTPS with `Access-Control-Allow-Origin: *`.
- Each deploy gives every file a new `Last-Modified` time and an ETag built
  from the deploy time and the file size. Neither header shows whether a
  file's contents changed.

**Geometry**

- The geometry is in Massachusetts State Plane meters: EPSG:26986 for
  districts and EPSG:6491 for precincts.
- `wards_pcts_subs_2022.geojson` is 7.8 MB raw, 1.97 MB gzipped. It has
  2,383 precinct pieces, including split pieces such as Boston `6-12A`.
- Reprojected to longitude/latitude and simplified to about 15 m, the
  precincts are about 600 KB gzipped as plain GeoJSON, before any sharing of
  borders.

**Precincts as the common unit**

- Every precinct piece carries all four district assignments, and they match
  ma-election-db's `precinct_district` (2021) table exactly. The one
  exception is Boston `6-12A`, which has no table row and no population.
- Dissolving pieces by district reproduces the official district areas to a
  median difference of 0.02%. Two upstream problems account for every larger
  difference:
  - Boston `6-12A` lies outside every official district and makes First
    Suffolk (Rep and Senate) look 0.3 square miles too large.
  - The Chelmsford `5A` and `5B` shapes were swapped, which moved about
    1.4 square miles between Second and Sixteenth Middlesex.
    ma-election-db corrected this on 2026-12-27
    (bwbensonjr/ma-election-db#2).
- Recomputing 2024 district PVI from precinct votes matches ma-election-db's
  published values to within 0.013 points for every district.

**Inconsistent district names**

- The precinct and election tables write ten State Senate names with "&"
  (`Norfolk & Middlesex`). The PVI, summary, demographics, and geometry files
  write them with "and".
- U.S. House districts appear as `1`–`9` in the precinct, PVI, and election
  files, but as `First`–`Ninth` in the summaries and geometry.

**Gaps in the published data**

- ma-election-db publishes no city/town boundaries.
- City/town demographics have no area and no density type.

**Your decisions from the exploration**

- the app: Svelte, Vite, TypeScript, and Leaflet
- the pipeline: Python with uv
- "change-driven" means skipping unchanged inputs
- this change builds the full first slice; address lookup comes later

## Goals / Non-Goals

**Goals:**

- Every number on the site can be traced to a published ma-election-db file
  and an input hash in the deployed manifest.
- All layers and all overlaps come from one source of geometry, the precinct
  pieces.
- The first view loads quickly. The app plus the data it needs at startup
  should stay under about 750 KB gzipped. Precinct shapes and election
  histories load on demand.
- The pipeline is deterministic, finishes in a few minutes in CI, and fails
  with an error rather than publishing doubtful data.
- The site is static files only: no server and no runtime dependence on
  ma-election-db.

**Non-Goals:**

- Geometry operations in the browser beyond drawing and highlighting. There
  is no point-in-polygon lookup. Address lookup will need full-resolution
  shapes and comes in a later change.
- Geometry for more than one redistricting cycle. The manifest and the
  identifiers record `redistricting_year`, so a later cycle can be added.
- Prerendered pages, server-side rendering, analytics, and end-to-end
  browser tests.
- Fixing upstream data. Problems are listed and reported here and fixed in
  ma-election-db or mapoli.

## Decisions

### 1. Repository layout: a Python pipeline and a Svelte app side by side

```
mapoli-website/
  pipeline/                  uv project (Python >= 3.12)
    pyproject.toml, uv.lock
    src/mapoli_data/         fetch, manifest, identity, geography, overlaps,
                             politics, demographics, summaries, contract,
                             validate, cli
    known_gaps.yaml          reviewed upstream gaps (Decision 8)
    tests/                   pytest, with small synthetic fixtures
  contract/                  JSON Schema per data file, generated, committed
  src/                       Svelte app
    lib/data/types.ts        generated from contract/, committed
  public/data/               pipeline output (gitignored)
  package.json, vite.config.ts, tsconfig.json
  .github/workflows/site.yml
```

The pipeline is run from the repo root as
`uv run --project pipeline mapoli-data build --out public/data`. The check
command is `mapoli-data check --site-url <url>`. Vite copies `public/` into
`dist/`, so the data is served at `<base>/data/`.

*Alternative considered:* two repositories, one for data and one for the app.
It was rejected because the data contract and the app change together, and a
single repo lets one workflow build and deploy both.

### 2. Geometry: geopandas for preparation, mapshaper for topology

The pipeline uses geopandas and pyproj to:

1. read the precinct GeoJSON in its own coordinate system
2. attach canonical identifiers from the precinct table and apply known gaps
3. measure areas in an equal-area projection (EPSG:5070), before
   simplification, for the area check and for town areas
4. reproject to EPSG:4326 and write a temporary GeoJSON file

It then runs mapshaper as a subprocess. mapshaper is pinned in
`package.json`, and Node is already required for the app build. The mapshaper
run does the following:

```
mapshaper -i precincts.geojson name=precinct
  -clean                                   snap and repair slivers
  -simplify weighted keep-shapes <pct>%    one simplification on the shared arcs
  -dissolve city_town + name=city_town     derived layers reuse the precinct arcs
  -dissolve state_rep + name=state_rep     (same for state_senate,
  ...                                       gov_council, us_house)
  -points inner + ...                      label points inside each feature
  -o format=topojson quantization=...      boundaries.topojson / precincts.topojson
```

The derived layers come from the simplified precinct arcs, so every district
and town edge is made of precinct edges. That is the "identical shared
borders" requirement in `atlas-geography`. Both output files use the same
quantization over the same extent, and a test checks that every boundary
vertex appears in the precinct file. The simplification percentage is tuned
against the size budget. The 1% area check always runs on the unsimplified
shapes.

*Alternatives considered:*

- The pure-Python `topojson` package: one runtime, but slower, and dissolving
  first with shapely unions can move shared vertices.
- Using the official district GeoJSON files: their borders would not line up
  with precincts and towns, and an upstream precinct error like the
  Chelmsford 5A/5B swap would draw a piece in one district but count it in
  another.
- Using mapoli's `city_town_2024.geojson` for towns: ma-election-db does not
  publish it, and it would not share borders with districts.

### 3. Precinct membership is the data model; overlaps are precomputed

Each precinct piece row holds its identifier, town, ward, precinct, four
district identifiers, population (from ACS precinct demographics), and
presidential votes. Everything else is aggregated from these rows:

- Town and district membership lists, and "whole town" flags.
- Overlaps for the 10 pairs of non-precinct layers. Each pair records the
  number of shared precincts, the shared population, and that population as a
  share of each side.
- "Entirely inside" flags. These come from precinct membership (every piece
  of A is in B), not from population, because ACS populations for split
  pieces are fractional estimates.

Overlaps are computed in the pipeline rather than in the browser. That keeps
the 100%-sum check in validation, keeps the app's logic to lookups, and costs
little: there are a few thousand overlap rows.

### 4. Data files and contract

```
public/data/
  manifest.json            inputs and outputs with hashes, years, gaps, versions
  boundaries.topojson      city_town + 4 district layers, label points   (startup)
  districts.json           217 districts: identity, names, incumbent, latest
                           election, PVI and history, summary, demographics,
                           counts                                         (startup)
  municipalities.json      351 towns: county, demographics, PVI, presidential
                           history, counts                               (startup)
  overlaps.json            10 layer pairs of overlap rows                (startup)
  precincts.topojson       precinct pieces                               (on demand)
  precincts.json           precinct rows: membership, population, votes,
                           PVI                                           (on demand)
  elections/<office>.json  election history per office                   (on demand)
```

`districts.json` includes each district's latest election. The office table
and a town's Voting tab can then show results without downloading full
histories.

Each file is defined by a pydantic model. The pipeline validates its output
against those models and exports JSON Schema to `contract/`, and the app's
`types.ts` is generated from that schema with json-schema-to-typescript. CI
regenerates both and fails if they differ from the committed copies. This
keeps the Python and TypeScript sides in sync without a shared language.
`manifest.json` holds a `schema_version`. It is raised when a field is removed
or renamed.

To make output deterministic:

- rows sort by canonical identifier, or by district number within an office
- JSON keys are sorted
- floats are rounded: shares to 4 decimals, PVI to 2, and areas to 4
  significant figures, so the smallest precinct pieces (about 0.0005 square
  miles) stay above zero
- only the manifest records a time

*Alternative considered:* the browser reads ma-election-db's CSVs and GeoJSON
directly. It was rejected because the browser would have to reproject and
join about 3 MB of compressed input on every visit, and any upstream schema
change would break the live site instead of failing a build.

### 5. Change detection by content hash

`mapoli-data check` does the following:

1. Downloads every input into a run cache, which `build` then reuses.
2. Computes a SHA-256 hash of each one.
3. Reads `<site>/data/manifest.json`.
4. Reports `changed` if any of these differ from the deployed manifest:
   - an input hash
   - the digest of `(district, effective_date)` for the summaries in force on
     the run date
   - the pipeline version, which is the repo commit

Comparing the commit means a code push whose deploy failed is retried by the
next daily run. The run date defaults to the UTC date and can be overridden
with `--as-of` for tests.

ETag and Last-Modified are not used, because they change on every
ma-election-db deploy (see Context). Conditional requests would not help. The
daily download is about 4 MB compressed.

*Alternatives considered:*

- Committing the generated data so that git diffs show changes: you did not
  choose this, and it would put generated files in the repo.
- Rebuilding only the outputs whose inputs changed: you did not choose this
  either. A full rebuild takes minutes.
- A push trigger from ma-election-db: it needs a cross-repo token. It can be
  added later on top of the same check.

### 6. One workflow for refresh and deploy

`.github/workflows/site.yml` runs on:

- `push` to `main`
- `schedule` (daily, off the hour)
- `workflow_dispatch`, with a boolean `force` input

```
build job
  checkout -> setup uv + node -> configure-pages (base_url)
  [schedule/dispatch, not force] mapoli-data check --site-url base_url
        unchanged -> stop the job successfully (no artifact, no deploy)
  mapoli-data build (reuses the check's download)
  uv run pytest ; npm ci ; npm run check (svelte-check, vitest) ; contract diff
  npm run build -> dist/ -> upload-pages-artifact
deploy job (needs build, only if an artifact was uploaded)
  deploy-pages  (permissions: pages write, id-token write; concurrency "pages")
```

A failure at any step stops the job before the upload, so the live site keeps
its last successful deployment. You turn on GitHub Pages once in the repo
settings, with GitHub Actions as the source.

### 7. App architecture

- **Base path.** Vite uses `base: "./"`, and data URLs resolve against the
  document's base, so the same build works at `/mapoli-website/` and at the
  root of a domain.
- **Hiding from search engines.** `index.html` carries
  `<meta name="robots" content="noindex">`. A `robots.txt` under a project
  subpath is ignored by crawlers.
- **View state.** One state module (Svelte 5 runes) holds `selected`, `base`,
  `overlays`, `shading`, and `tab`. The URL fragment is its serialization:
  `#/<layer>/<slug>?base=<layer>&overlays=a,b&shade=pvi|party|colors&tab=<tab>`,
  with default values left out.
  - Parsing and serializing are pure functions with unit tests.
  - A selection change calls `pushState`, and other changes call
    `replaceState`. `popstate` restores the state.
- **Map.**
  - Leaflet uses the canvas renderer, which handles about 2,400 precinct
    polygons.
  - topojson-client turns each layer into GeoJSON once and caches it.
  - The base layer is an interactive `L.geoJSON` with a style function.
    Overlays are outline-only and non-interactive. The selection outline is a
    separate top layer that stays when the base layer changes.
  - Labels use the published label points, placed greedily per zoom level
    and hidden when their boxes collide or do not fit inside the feature.
  - Map animations are skipped when the visitor prefers reduced motion.
- **Shading.**
  - PVI uses a diverging blue-to-red scale (the 11 classes of ColorBrewer
    RdBu) with a neutral midpoint and a hatched style for no data. It
    clamps at ±40, like the margin maps on the massnumbers blog, not ±15
    like mapoli's PVI maps: half of all precincts and nearly all of
    Boston's lean more than D+15, so a ±15 clamp drew most of Boston in one
    shade. Stops sit at 0, 5, 10, 20, 30, and 40 points either way, closer
    together near EVEN. The legend labels R+40, R+20, EVEN, D+20, and D+40.
  - Party uses fixed colors for D, R, and other. Party colors are for
    map shading only; in text, candidates read "Name (D-Waltham)", using
    ma-election-db's abbreviations (D, R, U, L, GR, NL; other parties in
    full) with no party color.
  - Map colors, like tmap's `MAP_COLORS`, give neighbors different colors
    from a soft qualitative palette. The app computes them when a layer is
    first shaded this way: two features are neighbors when their TopoJSON
    geometries share an arc (`topojson-client`'s `neighbors`), and a greedy
    DSatur coloring (the feature with the most differently colored
    neighbors next, ties to the most neighbors, then the identifier) takes
    the first palette color no neighbor has. The 2021 layers need at most
    five of the eight colors. The result is cached per layer and is the same
    on every load. Map colors replaced an earlier "none" option, which left the base
    layer unshaded; links with `shade=none` fall back to PVI.
  - The legend is built from the same scale objects as the map.
  - Base layer borders are a dark line whose weight grows with zoom, so
    neighbors with similar shades stay distinct. Overlays, the selection, and
    the hover highlight use their own colors and heavier weights on panes
    above the base layer.
- **Basemap.** Esri World Light Gray Canvas raster tiles, light enough to sit
  under shaded layers, with attribution. They need no key and draw through
  zoom 16; Leaflet enlarges zoom-16 tiles beyond that. The tile URL is a
  single constant. CARTO Positron was the first choice, but it now stamps
  "API KEY REQUIRED" across keyless tiles. OpenStreetMap standard tiles were
  rejected because their colors compete with the shading and their usage
  policy discourages this kind of use.
- **Panel.**
  - Tabs follow the ARIA tabs pattern.
  - One reusable table component handles sorting, filtering, row counts, row
    choice, and hover-to-highlight. At most 351 rows, so no grid library.
- **Search.**
  - The index is built at startup from districts, municipalities, and
    incumbents. It holds about 800 entries.
  - Normalization lowercases, strips punctuation, and maps ordinals to
    numerals ("first" and "1st" both become "1").
  - Ranking puts an exact name match first, then a match at the start of the
    name, then a match at the start of a later word.
  - The search code is written by hand and unit-tested.
- **Loading.**
  - The startup files load in parallel. Precinct files and per-office
    election files load the first time they are needed.
  - One loader handles caching, errors, and retry, for the
    error-with-retry requirement in `map-explorer`.

*Alternatives considered:*

- History-API paths such as `/state-senate/first-middlesex`: they need
  rewrites, which GitHub Pages cannot do without a `404.html` hack. Keeping
  mapoli.us slugs leaves room for prerendered paths later.
- Vector tiles (PMTiles or protomaps-leaflet): unnecessary at this data size.

### 8. Known gaps are data, reviewed in the repo

`pipeline/known_gaps.yaml` lists upstream problems. Each entry has an `id`, a
`kind`, the affected `records`, a `treatment`, a `reason`, and an optional
`upstream` link. It has one entry:

| id | kind | treatment |
|---|---|---|
| `boston-6-12a` | precinct missing from table | `exclude`: drop the piece from every layer. It has no population, votes, or district. Excluding it also brings First Suffolk (Rep and Senate) back within the area tolerance |

A second entry, `chelmsford-5a-5b` (area mismatch, `accept`), covered the
swapped Chelmsford 5A and 5B precinct shapes, which put Second and Sixteenth
Middlesex outside the area tolerance, until ma-election-db corrected them on
2026-12-27 (bwbensonjr/ma-election-db#2). The build then warned that the
entry no longer applied, and it was removed.

A third entry, `pvi-garbled-ordinals`, covered the district PVI file's
garbled State Rep names with two-digit ordinals (`1Eighth Essex` for
Eighteenth Essex) until ma-election-db fixed them on 2026-12-27 (commit
`ee580bb`). The fallback it used stays: a PVI row that matches a district
only by its `district_display` is a `district-name-resolved-by-display` gap,
which fails the build unless it is listed.

Every listed gap that applied is copied into the manifest and the build log.
An entry that no longer applies produces a warning, not a failure.

### 9. Identity and name reconciliation

- The precinct table (2021) defines the set of current districts: 160 + 40 +
  8 + 9.
- Names from every source go through one normalizer: trim, "&" becomes
  "and", and U.S. House numerals become ordinal words. The result is then
  looked up in that set.
- Short names replace ordinal words with numerals ("Tenth Suffolk" becomes
  "10th Suffolk"), which matches the PVI file's `district_display` for State
  Rep and Senate. The PVI file gives U.S. House districts only a numeral
  ("1"), so Governor's Council and U.S. House districts are named "Eighth
  District" and "8th District". Formal names use "and".
- Slugs follow mapoli.us `district_slug()`:
  - lowercase
  - "&" becomes "and"
  - commas removed
  - spaces become hyphens
  - numerals become ordinal words

  Town slugs follow the same rules. Precinct slugs are `<town>-<ward>-<pct>`,
  or `<town>-<pct>` when the ward is `-`.
- Election rows for names outside the current set are dropped (for example
  U.S. House 10). A current-cycle input with an unknown name fails the build.
- The PVI file's years after the redistricting year (2022 and 2024) are
  current-cycle input. Its earlier years (2008–2020) describe the pre-2021
  districts: they include `Fourth Berkshire` and the old Senate names, and
  lack `Nineteenth Worcester`. Rows for districts that no longer exist are
  dropped, like elections. Each PVI history year records whether it used the
  current boundaries.

### 10. Politics and demographics rules

- **Incumbent.** The winner of the latest election by date for the district,
  general or special.
- **Current boundaries.** An election uses the current boundaries if it falls
  on or after the first regular state election after the redistricting year.
  That date is read from the election data (2022-11-08 for the 2021 cycle),
  not hard-coded.
- **PVI for towns and precincts.** `mapoli/R/pvi_utils.R`, ported:
  - Compute the Democratic share of combined two-party votes for an election
    pair, then subtract the national share for the same pair from
    `ma_national_presidential_baseline.csv`. The pairs are
    2016 = 2016 + 2012, 2020 = 2020 + 2016, and 2024 = 2024 + 2020.
  - Town totals for 2012 come from the 2011-cycle precinct rows. Town
    boundaries did not change, so the totals are comparable.
  - Precinct-level history covers only the 2021-cycle years (2016–2024).
  - Labels round half up, with EVEN when the absolute value is below 0.5.
  - District PVI is taken as published. The recomputed 2024 value is only
    used to validate (tolerance 0.05).
- **Areas.** District and precinct areas come from `area_m2`. Town areas come
  from the unsimplified derived geometry in EPSG:5070.
- **Summaries.** The latest `effective_date` on or before the run date.

### 11. Pipeline conventions

- The uv project pins pandas, geopandas, pyogrio, pyproj, shapely,
  pydantic 2, httpx, and pyyaml. pytest and ruff are development
  dependencies.
- Code uses double-quoted strings.
- Unit tests use small synthetic fixtures: three towns, two districts per
  office, and hand-computed PVI. They cover normalization, PVI, overlaps,
  gaps handling, the unchanged check, and determinism.
- The full validation suite runs on the real inputs in every build.

## Risks / Trade-offs

- [Upstream precinct errors spread to every layer, as with Chelmsford 5A/5B]
  → The area check against the official geometry, plus the known-gaps list,
  makes every such case visible. Report upstream.
- [Simplification distorts small pieces] → `keep-shapes`. Area checks and
  town areas use unsimplified shapes. Nothing does point-in-polygon on the
  simplified data.
- [Population shares come from ACS interpolation, not counts] → Shares show
  as whole percentages. "Entirely inside" uses membership, not population.
- [District election history spans redistricting] → Elections are marked
  current or earlier (see `site-data-pipeline` and `district-details`).
- [An incumbent may have left office, since vacancies are not in the data]
  → The Overview shows the date of the election the incumbent last won. The
  sources view notes this limitation.
- [Two toolchains (uv and npm) in one repo and in CI] → Both lockfiles are
  committed, mapshaper is pinned, and the generated contract is checked in
  CI.
- [Esri tile terms or availability] → The tile URL is one constant, data
  layers draw without tiles, and OpenStreetMap is the fallback.
- [Leaflet slows down with precincts plus overlays] → Canvas renderer,
  precincts on demand, and a simplification tuned to the budget.
- [Hash URLs give no link previews and aren't crawled] → Accepted for an
  experiment that is not indexed anyway. Identifiers reuse mapoli.us slugs,
  so prerendered pages can map onto them later.

## Migration Plan

This is a new site. mapoli.us and the mapoli repo are not changed.

1. Implement the tasks on a branch. Run the pipeline and the app locally.
2. In the repo settings, turn on GitHub Pages with GitHub Actions as the
   source.
3. Merge to `main`. The push deploys the first build to
   `https://bwbensonjr.github.io/mapoli-website/`.
4. Check the scenarios in the specs on the live site, then wait for the next
   daily run to report unchanged.

**Rollback:** re-run the workflow on an earlier commit. To take the
experiment offline, turn off Pages. Neither affects mapoli.us.

## Open Questions

- **What boundaries do ma-election-db's 2008–2020 State Rep and Senate PVI
  values describe?** Answered during implementation: the pre-2021 districts.
  Those years name districts that the 2021 map dropped (`Fourth Berkshire`,
  `First Middlesex and Norfolk`) and lack the one it added
  (`Nineteenth Worcester`). The district Overview captions the PVI history as
  ma-election-db's series and marks 2008–2020 as the same-named district
  under its pre-2021 boundaries.
- **Where should the Chelmsford 5A/5B fix go?** Resolved: the 5A and 5B
  shapes were mislabeled. The fix went into mapoli's `pvi/` files and
  ma-election-db (bwbensonjr/ma-election-db#2), and the known-gaps entry was
  removed.
