# site-data-pipeline Specification

## Purpose

Builds every file the atlas loads from the published ma-election-db. The build
reconciles names across sources, derives the figures the views show, checks
its own output, and rebuilds only when upstream content has changed.

## Requirements

### Requirement: Inputs come from the published ma-election-db
The pipeline SHALL read every input from the published ma-election-db site
over HTTPS and SHALL NOT require a local checkout of ma-election-db or mapoli.
The inputs are election summaries, district PVI, demographics, the
precinct-to-district table, precinct presidential votes, national presidential
totals, district summaries, and the 2021 district and precinct geometry.

#### Scenario: Build on a machine without sibling checkouts
- **WHEN** the pipeline runs on a machine that has no ma-election-db or mapoli checkout
- **THEN** it downloads every input from the published ma-election-db URLs and completes the build

#### Scenario: An input cannot be downloaded
- **WHEN** any input download fails or returns a non-success HTTP status
- **THEN** the build fails with an error naming that input and publishes no data

### Requirement: Input changes are detected by content
The pipeline SHALL record the SHA-256 hash and byte size of every input in the
build manifest. It SHALL compute them from the downloaded bytes, not from HTTP
headers such as ETag or Last-Modified.

#### Scenario: ma-election-db redeploys without changing a file
- **GIVEN** ma-election-db was redeployed, so every file has a new ETag and Last-Modified time, but no file's contents changed
- **WHEN** the pipeline hashes the inputs
- **THEN** every hash equals the hash in the previous build's manifest

### Requirement: Unchanged inputs skip the rebuild
The pipeline SHALL provide a check that compares the deployed site's manifest
with the current input hashes and with the district summary versions in force
on the run date. The check SHALL report unchanged only when all of them match.
Otherwise it SHALL list what differs. A missing or unreadable deployed
manifest SHALL count as changed.

#### Scenario: Nothing changed upstream
- **WHEN** the check runs and every input hash and in-force summary version matches the deployed manifest
- **THEN** it reports unchanged and no data is rebuilt

#### Scenario: One input changed
- **WHEN** the check runs after ma-election-db published new election summaries
- **THEN** it reports changed and names the election summaries input

#### Scenario: First deployment
- **WHEN** the check runs and the deployed site has no manifest
- **THEN** it reports changed

#### Scenario: A dated summary takes effect
- **WHEN** no input changed, but a district summary's effective date has arrived since the last build
- **THEN** the check reports changed

### Requirement: Builds are deterministic
Given the same input files and the same run date, the pipeline SHALL produce
byte-identical outputs. The one exception is the build time recorded in the
manifest.

#### Scenario: Rebuilding from the same inputs
- **WHEN** the pipeline runs twice on the same day against unchanged inputs
- **THEN** every output file other than the manifest has the same hash both times

### Requirement: Each district has one canonical identity
The pipeline SHALL give each current district one identity, made of an office
slug (`state-rep`, `state-senate`, `gov-council`, `us-house`) and a district
slug that matches the mapoli.us URLs. It SHALL map every source's spelling of
a district to that identity, treating "&" as "and" and U.S. House numerals as
ordinal words.

#### Scenario: Ampersand and "and" spellings
- **WHEN** the precinct table names the Senate district "Norfolk & Middlesex" and the PVI file names it "Norfolk and Middlesex"
- **THEN** both resolve to `state-senate/norfolk-and-middlesex`

#### Scenario: Numeral and ordinal spellings
- **WHEN** the precinct table names U.S. House district "8" and the summaries name it "Eighth"
- **THEN** both resolve to `us-house/eighth`

#### Scenario: Unmappable district name
- **WHEN** the precinct table, current PVI, demographics, summaries, or geometry names a district that matches no canonical identity
- **THEN** the build fails with an error naming the file and the name

### Requirement: Incumbent for each district
For each current district, the pipeline SHALL publish as incumbent the winner
of the most recent general or special election held under that district's
name. It SHALL include the incumbent's party, home city or town, and the date
of that election.

#### Scenario: Seat filled in a special election
- **WHEN** a district's most recent election is a special election held after the last regular election
- **THEN** the special election's winner is the incumbent

#### Scenario: Seat filled in a regular election
- **WHEN** a district's most recent election is the November 3, 2026 general election
- **THEN** that election's winner is the incumbent

### Requirement: Former members for each district
For each current district, the pipeline SHALL publish every person other than
the incumbent who won a general or special election held under that
district's name, newest first. Each SHALL include the name, party, the dates
of the first and last elections they won, and whether any of those wins was
under the current boundaries.

#### Scenario: Former State Representative
- **WHEN** the pipeline builds the 37th Middlesex State Representative district
- **THEN** its former members include James B. Eldridge, with his first and last winning elections in 2002 and 2006, marked as won only under earlier boundaries

#### Scenario: Incumbent is not a former member
- **WHEN** a district's incumbent also won earlier elections for that district
- **THEN** the incumbent does not appear among its former members

#### Scenario: Separate stints are one entry
- **WHEN** a person won a district, lost it, and later won it again
- **THEN** they appear once among its former members, with their first and last winning elections

### Requirement: Election history for each district
For each current district, the pipeline SHALL publish every general and
special election in ma-election-db held under that district's name, newest
first. Each election SHALL include its date, whether it was a special
election, whether it was held under the current boundaries, the winner, and
the Democratic, Republican, and third-party candidates' names, votes, and
percentages.

#### Scenario: History spans redistricting
- **WHEN** a district's history includes the 2020 general election
- **THEN** that election is marked as held under earlier boundaries, and the elections from November 8, 2022 on are marked as held under the current boundaries

#### Scenario: Districts that no longer exist
- **WHEN** ma-election-db has elections for a district name that is not a current district, such as U.S. House district 10
- **THEN** those elections are left out and the build does not fail

### Requirement: District PVI and its history
For each current district, the pipeline SHALL publish ma-election-db's PVI for
the latest PVI year as the district's PVI. It SHALL publish every PVI year that
ma-election-db has for that district as the district's PVI history.

#### Scenario: Senate district with six PVI years
- **WHEN** ma-election-db publishes a Senate district's PVI for 2008, 2012, 2016, 2020, 2022, and 2024
- **THEN** the district's PVI is the 2024 value and its history lists all six years

#### Scenario: Office with a single PVI year
- **WHEN** ma-election-db publishes only a 2024 PVI for a Governor's Council district
- **THEN** the district's PVI is the 2024 value and its history has that one year

### Requirement: PVI for cities, towns, and precincts
The pipeline SHALL compute PVI for each city or town and each precinct from
precinct presidential votes and national totals. PVI is the Democratic share
of the two-party vote in the latest two presidential elections combined, minus
the same national share, in points. The label SHALL be "EVEN" when the value
is under 0.5 points from zero, and otherwise "D+n" or "R+n", where n is the
size rounded half up.

#### Scenario: Town PVI from its precincts
- **WHEN** the pipeline computes the 2024 PVI for a town
- **THEN** it sums the 2024 and 2020 Democratic and Republican votes of all the town's precincts, and subtracts the national Democratic two-party share for 2024 and 2020 combined from the town's

#### Scenario: Label near zero
- **WHEN** a computed PVI is 0.3 points
- **THEN** its label is "EVEN"

#### Scenario: Precinct without votes
- **WHEN** a precinct has no presidential votes for one or both of the two elections
- **THEN** it has no PVI, and the data marks the PVI as unavailable instead of zero

### Requirement: Presidential history for cities and towns
For each city or town, the pipeline SHALL publish the Democratic and
Republican presidential votes and the Democratic two-party share for every
presidential election in the precinct vote data from 2012 on. It SHALL also
publish PVI for each of those years that has an earlier election to pair
with.

#### Scenario: Boston's presidential history
- **WHEN** the pipeline builds Boston's presidential history
- **THEN** it lists votes and Democratic share for 2012, 2016, 2020, and 2024, and PVI for 2016, 2020, and 2024

### Requirement: Demographics for districts, towns, and precincts
For each district, city or town, and precinct, the pipeline SHALL publish the
following from the latest census year:

- population
- area in square miles
- median household income
- median age
- the shares below poverty, with a college degree, white working-class, minority, white, Black, Asian, and Hispanic

Districts SHALL also carry their density type.

#### Scenario: Town area
- **WHEN** ma-election-db's city and town demographics have no area column
- **THEN** the pipeline computes each town's area from its boundary in an equal-area projection, before simplification

### Requirement: Current district summary
For each current district, the pipeline SHALL publish the summary with the
latest effective date on or before the run date, together with that date.

#### Scenario: Newer summary in force
- **WHEN** a district has summaries dated 2023-01-04 and 2026-12-18 and the pipeline runs on 2026-12-27
- **THEN** it publishes the 2026-12-18 summary

#### Scenario: Future-dated summary
- **WHEN** a district has a summary dated after the run date
- **THEN** the pipeline publishes the latest earlier summary instead

### Requirement: Builds fail on validation errors
The pipeline SHALL check its outputs before publishing them. If any check
fails, it SHALL publish nothing and SHALL name every failing record. The
checks SHALL cover that every district and town has its required data, that
the outputs match the data schema, and that district PVI recomputed from
precincts agrees with the published values.

#### Scenario: District without an incumbent
- **WHEN** a current district has no election in ma-election-db
- **THEN** the build fails and names the district

#### Scenario: Recomputed PVI disagrees with ma-election-db
- **WHEN** a district's PVI recomputed from its precincts differs from ma-election-db's published 2024 value by more than 0.05 points
- **THEN** the build fails and lists the district with both values

#### Scenario: Output does not match the schema
- **WHEN** an output file is missing a required field or has a field of the wrong type
- **THEN** the build fails and names the file and the field

### Requirement: Known upstream gaps are listed and reported
The pipeline SHALL read a reviewed list of known upstream data gaps. Each
entry SHALL give the affected records, a reason, and how the build treats
them. A listed gap SHALL NOT fail the build, and SHALL be reported in the
build log and the manifest. A gap that is not listed SHALL fail the build. A
listed gap that no longer occurs SHALL produce a warning.

#### Scenario: Boston Ward 6 Precinct 12A
- **WHEN** the precinct geometry includes Boston Ward 6 Precinct 12A, which has no row in the precinct-to-district table and no population, and the gap is listed
- **THEN** the build continues, treats the piece as the list entry says, and reports the gap

#### Scenario: New gap upstream
- **WHEN** a precinct piece is missing from the precinct-to-district table and is not listed
- **THEN** the build fails and names the precinct

#### Scenario: Gap fixed upstream
- **WHEN** a listed gap no longer occurs in the inputs
- **THEN** the build succeeds and warns that the entry can be removed

### Requirement: Published data contract
The pipeline SHALL write its outputs as static files in one data directory,
described by a versioned schema, plus a manifest. The manifest SHALL record:

- the schema version, build time, and pipeline version
- each input's URL, hash, and size, and each output's hash
- the redistricting, PVI, and census years in use
- the latest election date
- any known gaps that applied

#### Scenario: Manifest after a build
- **WHEN** a build completes
- **THEN** the manifest lists every input and output with its hash, plus the years and the latest election date in use

### Requirement: One command builds the data locally
The pipeline SHALL build all of the site's data on a developer machine with a
single command, writing the same files the deployment publishes. It SHALL
provide the unchanged-input check as a separate command.

#### Scenario: Local build for app development
- **WHEN** a developer runs the build command in a fresh clone
- **THEN** the data directory holds every file the app loads, and the app runs against it locally
