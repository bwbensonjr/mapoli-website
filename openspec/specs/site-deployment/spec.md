# site-deployment Specification

## Purpose

Defines when the atlas is built and published to GitHub Pages. Covers how
data refreshes reach the live site, how unchanged inputs are skipped, and the
guarantees the deployed site makes about where it loads data from.

## Requirements

### Requirement: Pushes to main deploy the site
Every push to the `main` branch SHALL run the data pipeline, build the app, and
deploy the result to this repository's GitHub Pages site, regardless of
whether the inputs changed.

#### Scenario: Code change merged
- **WHEN** a commit is pushed to `main`
- **THEN** the site is rebuilt from freshly downloaded inputs and deployed

### Requirement: Scheduled and manual refreshes skip unchanged inputs
A refresh SHALL run once a day and on demand. Each refresh SHALL first run the
unchanged-input check against the deployed site's manifest. When the check
reports unchanged, the refresh SHALL end successfully without building or
deploying. A manual run SHALL be able to force a rebuild.

#### Scenario: Daily refresh with nothing new
- **WHEN** the daily refresh runs and the check reports unchanged
- **THEN** the run ends successfully without deploying and logs that the inputs are unchanged

#### Scenario: Daily refresh after an ma-election-db update
- **WHEN** the daily refresh runs after ma-election-db published new data
- **THEN** the site is rebuilt and deployed, and the run log lists the inputs that changed

#### Scenario: Forced manual run
- **WHEN** a maintainer starts a manual run with the force option
- **THEN** the site is rebuilt and deployed even though the inputs are unchanged

### Requirement: Failed builds leave the live site untouched
When the pipeline's validation or the app build fails, the deployment SHALL
NOT publish anything. The live site SHALL keep serving the last successful
build, and the run SHALL be marked as failed.

#### Scenario: Validation failure during a refresh
- **WHEN** a refresh's pipeline run fails validation
- **THEN** the run fails with the validation errors and the live site still serves the previous build

### Requirement: The deployed site is self-contained
The deployed site SHALL load its app code and data only from its own
deployment. Its only external requests SHALL be basemap tiles. It SHALL work
under any base path, including a repository subpath such as
`/mapoli-website/` and the root of a custom domain.

#### Scenario: No runtime requests to ma-election-db
- **WHEN** a visitor uses the atlas
- **THEN** no request goes to the ma-election-db site

#### Scenario: Served from a repository subpath
- **WHEN** the site is served at `https://<owner>.github.io/mapoli-website/`
- **THEN** every script, style, and data file loads from under that path

### Requirement: The manifest is published at a stable path
The deployed site SHALL serve the data manifest at `data/manifest.json` under
its base path, so the unchanged-input check can read it.

#### Scenario: Check reads the live manifest
- **WHEN** the unchanged-input check runs against the deployed site
- **THEN** it reads `data/manifest.json` from the site's base URL

### Requirement: The experimental site is not indexed
While it runs alongside mapoli.us, every page of the deployed site SHALL tell
search engines not to index it.

#### Scenario: Crawler visits the site
- **WHEN** a search engine requests the site's page
- **THEN** the response includes a robots `noindex` directive
