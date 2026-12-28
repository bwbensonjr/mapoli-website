# mapoli 

A Massachusetts legislative district atlas

## Goals 

- Experiment with alternative approaches to presenting the information
  from the mapoli.us website.
- Look at using a single page approach with a map and detail tabs that
  change based on what is selected and being viewed.
- The website still needs to be served from GitHub pages.
- Geometries
  - Precincts
  - City/Town
  - State Representative
  - State Senate
  - Governor's Council
  - U.S. House
- In addition to the legislative district views, there should also be
  a city/town view for each of the 351 Massachusetts cities and towns.
- It should be possible to view similar types of detail to what is
  currently shown in the "All Districts" and district-based views, but
  it should be easier to add viewable overlays to see how city/towns,
  precincts, or another office's districts overlap.

## Architecture 

- Do not use R, but rather Leaflet and more mainstream website tools and libraries.
- Prefer a clean representation of the data from a change-driven data pipeline
- A clean, data-driven user interface design optimized for answering user questions.
- Address search calls the public
  [MassGIS geocoding service](https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/MASSGIS_COMPOSITE_PRO/GeocodeServer)
  from the browser, since the site has no server of its own. Only search
  text that looks like a street address is sent. The districts for an
  address come from the atlas's own shapes, not from the geocoder. To check
  the service and its CORS headers, run
  `LIVE_GEOCODER=1 npx vitest run src/lib/geocode.live.test.ts`.

## Use cases/user questions 

- Who are the legislators representing a particular municipality or
  address? Type a street address into search to pin it and list its town,
  precinct, and districts.
- What is the legislative history and partisan lean (PVI) of a
  legislative district or municipality?
- What are the State Representative districts for the City of Boston.

## Development

The repository has two parts that meet at a data contract:

- `pipeline/`: `mapoli-data`, a Python (uv) project that builds the atlas's
  data files from the published
  [ma-election-db](https://bwbensonjr.github.io/ma-election-db/data/) and
  validates them. See [`pipeline/README.md`](pipeline/README.md).
- `src/`: the Svelte, TypeScript, and Leaflet app, built with Vite.
- `contract/`: the JSON Schema for the data files. The app's types in
  `src/lib/data/types.ts` are generated from it.

You need [uv](https://docs.astral.sh/uv/) and Node.js 22.12 or later (or 24).
Run every command from the repo root.

```bash
npm ci
uv run --project pipeline mapoli-data build --out public/data
npm run dev
```

`npm ci` installs the app's dependencies and the mapshaper version that the
data build uses. `mapoli-data build` downloads the inputs into `.cache/` and
writes the data files to `public/data/`, which is not committed. `npm run dev`
serves the atlas at http://localhost:5173/ with that data.

Before committing, run the checks that CI runs:

```bash
npm run check
uv run --project pipeline pytest pipeline
```

`npm run check` runs svelte-check, which fails on any warning, and the Vitest
tests. `npm run build` writes the site, including `public/data/`, to `dist/`.

After changing the pipeline's data models, regenerate the contract and the
app's types, and commit both:

```bash
uv run --project pipeline mapoli-data schema
npm run types
```

## Deployment

The atlas is served by GitHub Pages at
https://bwbensonjr.github.io/mapoli-website/ and deployed by the workflow
`.github/workflows/site.yml` ("Build and deploy the atlas").

Turn on Pages once: in the repository's **Settings > Pages**, set **Source**
to **GitHub Actions**. Until then the workflow fails at its "Find the site
URL" step.

The workflow runs:

- **On every push to `main`.** It always builds and deploys.
- **Daily at 10:17 UTC.** It first compares the inputs, the summaries in
  force, and the pipeline version with the deployed `data/manifest.json`. If
  nothing changed, it stops without deploying.
- **When started by hand.** From the Actions tab, choose "Build and deploy
  the atlas", then **Run workflow**. It compares first, as the daily run
  does. To build and deploy even when nothing changed, tick "Build and deploy
  even if the inputs are unchanged", or run:

  ```bash
  gh workflow run site.yml -f force=true
  ```

Each run builds the data, runs the pipeline's lint and tests, runs
`npm run check`, confirms that the contract and app types are up to date,
builds the app, uploads `dist/`, and deploys it. A failure at any step stops
the run before the upload, so the live site keeps its last successful
deployment.

Reading a run's log:

- **Compare the inputs with the deployed site** prints `unchanged`, or
  `changed` with one line for each difference. After `unchanged`, the
  remaining build steps and the whole deploy job show as skipped. Push runs
  and forced runs skip this step.
- **Build the data** prints the known gaps that applied, any warnings, and
  the raw and gzipped size of each data file, ending with the gzipped size of
  the startup data. A build that fails says why on its last line.
- **Deploy to GitHub Pages**, in the deploy job, links to the deployed site.

To follow runs from a terminal, list them, then show the log of a failed
step (`gh run view` asks which run when you give no run ID):

```bash
gh run list --workflow site.yml
```

```bash
gh run view --log-failed
```
