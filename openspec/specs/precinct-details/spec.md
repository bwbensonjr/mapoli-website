# precinct-details Specification

## Purpose

Defines what the atlas shows about a single precinct piece, the smallest unit
the atlas maps: where it is, which districts and legislators it belongs to,
how it voted for president, and who lives there.

## Requirements

### Requirement: Precinct details
Selecting a precinct piece SHALL show:

- its city or town, ward, and precinct
- its State Representative, State Senate, Governor's Council, and U.S. House districts, each with its incumbent and party
- its population
- its presidential votes and Democratic two-party share for each election in the current redistricting cycle's data
- its PVI

Choosing any of its districts or its city or town SHALL select that feature.

#### Scenario: Boston precinct
- **WHEN** the user selects Boston Ward 6 Precinct 9
- **THEN** the panel shows Boston, Ward 6, Precinct 9, its four districts with their incumbents, its population, its 2016, 2020, and 2024 presidential results, and its PVI

#### Scenario: Precinct without PVI
- **WHEN** the user selects a precinct that has no PVI
- **THEN** the PVI is shown as unavailable rather than as zero or EVEN

### Requirement: Precinct layer overview
When the base layer is precincts and nothing is selected, the panel SHALL ask
the user to click a precinct or search for a city or town. It SHALL explain
that a city or town's Precincts tab lists all of its precincts.

#### Scenario: Precincts as the base layer
- **WHEN** the user makes precincts the base layer with nothing selected
- **THEN** the panel shows that prompt instead of a statewide table of every precinct
