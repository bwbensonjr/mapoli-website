# mapoli-data

`mapoli-data` builds the atlas's data files from the published
[ma-election-db](https://bwbensonjr.github.io/ma-election-db/data/). It
downloads every input and checks it. It then derives all six map layers from
the precinct pieces, computes overlaps, PVI, and histories, validates the
result against the data contract, and writes `public/data/`. A build that
finds a problem publishes nothing.

## Requirements

- [uv](https://docs.astral.sh/uv/). It installs the Python version in
  `.python-version` (3.13; the project needs 3.12 or later) and the pinned
  dependencies on first use.
- Node.js 22.12 or later, or 24, with `npm ci` run at the repo root. The
  build runs the mapshaper version pinned in `package.json` from
  `node_modules/.bin`. To use another copy, set `MAPSHAPER` to the path of its
  executable.

## Commands

Run every command from the repo root.

```bash
npm ci
uv run --project pipeline mapoli-data build --out public/data
```

`build` downloads the inputs into `.cache/inputs`, then builds and validates
`public/data/`. It prints the known gaps that applied, any warnings, and each
output's raw and gzipped size.

```bash
uv run --project pipeline mapoli-data check --site-url https://bwbensonjr.github.io/mapoli-website/
```

`check` downloads the inputs and compares them with the deployed
`data/manifest.json`. It prints `unchanged` or `changed`, with each
difference. In CI, `--github-output` also writes `changed=true` or
`changed=false` to `$GITHUB_OUTPUT`. A build that follows a check in the same
run passes `--reuse-inputs` to use that download instead of fetching again.

```bash
uv run --project pipeline mapoli-data schema
npm run types
```

`schema` writes the data contract to `contract/atlas-data.schema.json`, and
`npm run types` generates `src/lib/data/types.ts` from it. Commit both. CI
regenerates them and fails if either differs.

```bash
uv run --project pipeline pytest pipeline
uv run --project pipeline pytest pipeline -m "not live"
uv run --project pipeline ruff check pipeline
uv run --project pipeline ruff format --check pipeline
```

Tests marked `live` use the published ma-election-db. They reuse
`.cache/inputs` and download it once if it is missing. `-m "not live"` runs
only the offline tests, which use a small synthetic atlas
(`tests/synthetic.py` and `tests/synthetic_inputs.py`).

Options for `build` and `check`:

| Option | Default | Meaning |
|---|---|---|
| `--as-of DATE` | today (UTC) | Run date. It picks the district summaries in force. |
| `--cache-dir DIR` | `.cache/inputs` | Where inputs are downloaded. |
| `--base-url URL` | the published ma-election-db | Where inputs are downloaded from. |
| `--pipeline-version TEXT` | `$GITHUB_SHA`, else the git commit, with `-dirty` for local edits | Recorded in the manifest, and compared by `check`. |
| `--out DIR` (build) | `public/data` | Output directory. |
| `--reuse-inputs` (build) | off | Use the inputs already in the cache, after checking their hashes. |
| `--known-gaps FILE` (build) | `pipeline/known_gaps.yaml` | The reviewed gap list. |
| `--site-url URL` (check) | required | Base URL of the deployed atlas. |
| `--github-output` (check) | off | Also write `changed=...` to `$GITHUB_OUTPUT`. |

## Inputs

Every input comes from `https://bwbensonjr.github.io/ma-election-db/data/`.
The list lives in `INPUTS` in `src/mapoli_data/config.py`.

| Key | Path | Used for |
|---|---|---|
| `election_summaries` | `ma_general_election_summaries.csv.gz` | incumbents, latest elections, histories |
| `district_pvi` | `pvi/ma_district_pvi.csv.gz` | district PVI and PVI history |
| `district_demographics` | `demographics/ma_district_demographics.csv.gz` | district measures and density type |
| `city_town_demographics` | `demographics/ma_city_town_demographics.csv.gz` | town measures and county |
| `precinct_demographics` | `demographics/ma_precinct_demographics.csv.gz` | precinct measures and population weights |
| `precinct_district` | `precinct/ma_precinct_district.csv.gz` | the district registry and precinct membership (2021 rows) |
| `precinct_presidential_vote` | `precinct/ma_precinct_presidential_vote.csv.gz` | town and precinct votes and PVI |
| `national_presidential_baseline` | `precinct/ma_national_presidential_baseline.csv` | national shares for PVI |
| `district_summaries` | `district_summaries.csv` | the summary in force for each district |
| `geometry_state_rep` | `geometry/2021/house2021.geojson` | district numbers and the area check |
| `geometry_state_senate` | `geometry/2021/senate2021.geojson` | district numbers and the area check |
| `geometry_gov_council` | `geometry/2021/govcouncil2021.geojson` | district numbers and the area check |
| `geometry_us_house` | `geometry/2021/congressma118.geojson` | district numbers and the area check |
| `geometry_precinct` | `geometry/2021/wards_pcts_subs_2022.geojson` | the precinct pieces every layer is built from |

Inputs are compared by the SHA-256 of their bytes. The published site gives
every file a new ETag and Last-Modified time on each deploy, so neither header
says whether a file changed.

## Outputs

| File | Loaded | Holds |
|---|---|---|
| `manifest.json` | at startup | schema and pipeline versions, build time, run date, input and output hashes, years in use, latest election date, the known gaps that applied |
| `boundaries.topojson` | at startup | towns and the four district layers, with label points |
| `districts.json` | at startup | the 217 districts: names, number, incumbent, latest election, PVI and its history, summary, demographics, counts |
| `municipalities.json` | at startup | the 351 cities and towns: county, PVI, presidential history 2012-2024, demographics, counts |
| `overlaps.json` | at startup | population-weighted overlaps for the 10 pairs of non-precinct layers |
| `precincts.topojson` | on demand | the 2,382 precinct pieces |
| `precincts.json` | on demand | each precinct's districts, presidential results 2016-2024, PVI, demographics |
| `elections/<office>.json` | on demand | each office's election history by district, newest first |

The models in `src/mapoli_data/contract.py` define every file. Rows sort by
identifier, or by district number within an office. Keys are sorted, and
floats are rounded: shares to 4 decimals, PVI to 2, and areas to 4
significant figures. Two builds of the same inputs on the same run date differ
only in the manifest's `built_at`. Raise `SCHEMA_VERSION` in `config.py` when
a field is removed or renamed.

## What a build checks

A build collects every problem it finds and fails with the whole list. It
writes into a staging directory beside `--out` and replaces the output
directory only after every check passes, so a failed build leaves the last
good output in place. A build checks that:

- every current-cycle input names only districts in the 2021 precinct table:
  160 State Representative, 40 State Senate, 8 Governor's Council, and 9 U.S.
  House
- every precinct piece is in exactly one feature of each layer, and every town
  and district has at least one piece
- there are 351 towns
- each district's area is within 1% of the official 2021 geometry, measured
  before simplification
- every label point lies inside its feature, and every district and town
  border is made of precinct borders
- overlap shares total 100% for each feature
- every district has an incumbent, a PVI, a summary in force, demographics,
  and a district number, and every town has a PVI
- each district's 2024 PVI, recomputed from precinct votes, is within 0.05 of
  ma-election-db's
- every file matches its contract model
- every problem found in the inputs is listed in `known_gaps.yaml`

## Known gaps

`known_gaps.yaml` lists upstream problems that have been reviewed. Each entry
has an `id`, a `kind`, the affected `records`, a `treatment` (`exclude` drops
the records from every output; `accept` builds them as published), a
`reason`, and an optional `upstream` link. Every entry that applied is printed
by the build and copied into the manifest.

When a build fails with `problems not in known_gaps.yaml`, the message gives
the kind, the record, and the details:

1. Find the cause in ma-election-db. If it can be fixed there, fix it, deploy
   ma-election-db, and build again.
2. If the problem has to stay for now, add an entry with that `kind` and
   record, the treatment, and a `reason` that says what is wrong and how it
   shows up in the atlas. Link the upstream issue in `upstream` if there is
   one.
3. Build again and read the reported gap.

When an upstream fix makes an entry stop applying, the build warns
`known gap <id> no longer occurs` (or names the records it no longer applies
to). Remove the entry or those records then.

Kinds the build reports today:

| Kind | Raised when |
|---|---|
| `precinct-missing-from-table` | a precinct piece has no row in the 2021 precinct table |
| `area-mismatch` | a district's derived area is more than 1% from the official geometry |
| `district-name-resolved-by-display` | a PVI row matches a district only by its display name |

## Adding a redistricting cycle

The atlas shows one set of district boundaries, chosen by `REDISTRICTING_YEAR`
in `config.py` (2021). When ma-election-db publishes a new cycle:

1. Confirm that ma-election-db has the new cycle's rows in
   `precinct/ma_precinct_district.csv.gz` (`redistricting_year`), precinct
   votes mapped to it, and geometry under `geometry/<year>/`.
2. Set `REDISTRICTING_YEAR`. Point the five geometry inputs in `INPUTS` at
   the new files, and set the precinct geometry's property names in
   `PRECINCT_GEOMETRY_COLUMNS` (`inputs.py`) if they changed.
3. Update `EXPECTED_DISTRICTS` if an office gained or lost districts.
4. Build. The district registry comes from the new precinct table, so any
   input that still names an old district fails with that name. The start of
   the current boundaries is the first regular state election after the
   redistricting year, read from the data. PVI years after the redistricting
   year must name current districts, and earlier years describe the old
   districts.
5. Review `known_gaps.yaml`: entries for the old map will warn that they no
   longer apply, and new problems will fail the build until they are listed
   or fixed.
6. If the data files change shape, raise `SCHEMA_VERSION`, then run
   `mapoli-data schema` and `npm run types`.

## Cleaning the precinct mosaic

The 2022 precinct map does not tile cleanly. About 8,300 cracks, each under
10 m wide, run between neighboring precincts and often join into networks
kilometers long. More than 1,000 pairs of precincts overlap, and a few
precincts carry strips a few meters wide that run between their neighbors.
Each district is dissolved from its precincts, so any of these can leave a
thin strip of one district (or of nothing) inside another. The map draws that
strip as a stray line, as it once did in Second Middlesex and Second
Franklin. The build cleans the precincts in two stages before it dissolves
them.

`src/mapoli_data/repair.py` works on the unsimplified pieces, in meters:

| Step | What it does |
|---|---|
| overlaps | Gives each overlap to the precinct whose body covers it. A precinct's body is the precinct minus its strips narrower than 20 m. Where both bodies cover it, the larger precinct keeps it. |
| strips | Trims strips under 12 m wide and over 200 m long that lie inside the map, not on the coast or the state line. Small parts that this cuts off go with them. |
| outer cracks | Fills cracks that open onto the coast or the state line. Each one is split among the precincts along it, nearest precinct first. |

Then mapshaper's `-clean` fills the interior cracks (`SimplifySettings` in
`src/mapoli_data/geography.py`):

| Setting | Value | Why |
|---|---|---|
| `snap-interval` | 0.00005 degrees (about 4-5 m) | Snaps facing vertices across a crack. That pinches each long crack into short gaps, and each gap is filled from the precincts it borders. Without it, a crack network goes whole to one precinct and becomes a strip reaching into its neighbors. |
| `gap-width` | 70 m | Gaps narrower than this are filled. The width is pinned because mapshaper's automatic value moves with the geometry. Ponds and other real holes are wider. |
| `close-outer-gaps` | on | Pinches the narrow mouths of outer cracks that the repair step left open. |

The live test `test_districts_have_no_stray_lines` builds the topology and
fails if a feature has a notch narrower than 8 m and longer than 300 m, or a
hole narrower than 12 m. Before these steps it found 57 such problems. A few
coastal notches remain, and they are real: they are inlets in a single
precinct's own shoreline, such as Chilmark's.

## Simplification and the size budget

The design's goal is that the app plus the data it loads at startup stay
under about 750 KB gzipped. Precinct shapes, precinct rows, and election
histories load on demand.

The setting lives in `SimplifySettings` in `src/mapoli_data/geography.py`:

| Setting | Value |
|---|---|
| mapshaper simplification | `-simplify weighted keep-shapes 85%` |
| TopoJSON quantization | 100,000 (about 3 m east-west and 2 m north-south across Massachusetts) |

The source precincts have only about 94,000 distinct vertices, so even
unsimplified boundaries fit the budget. The setting is chosen for accuracy
at the zoom levels where precincts are read, not for size. Measured on
2026-12-27 with mapshaper 0.8.36 (gzipped sizes; displacement is how far
removed vertices lie from the simplified line):

| Retained | boundaries.topojson | precincts.topojson | Mean displacement | Simplification threshold |
|---|---|---|---|---|
| 30% | 102 KB | 228 KB | 35.7 m | 71.6 m |
| 50% | 130 KB | 275 KB | 21.2 m | 40.2 m |
| 70% | 159 KB | 318 KB | 12.9 m | 23.7 m |
| **85%** | **182 KB** | **350 KB** | **4.2 m** | **12.3 m** |
| 100% | 197 KB | 377 KB | 0 m | none |

At 85% the startup data is about 314 KB gzipped. That leaves about 436 KB of
the budget for the app bundle, which holds Leaflet, Svelte, and the app.
At 30%, removed vertices sat a median 20 m from the simplified line. That is
about 11 pixels at zoom 16, enough to pull a precinct border visibly off the
street it follows on the basemap.

The displacement figures come from mapshaper's `stats` option on the
prepared pieces (`-clean -simplify weighted keep-shapes <pct>% stats`). To
measure the sizes again, change `retain_percent` and run a build, which
prints every output's raw and gzipped size and the startup total. The
coverage and area checks run on every build. The area check uses the
unsimplified shapes, so the setting cannot move a district outside its 1%
tolerance.
