# municipality-details Specification

## Purpose

Defines what the atlas shows about Massachusetts' 351 cities and towns: who
represents each one, how each office's districts divide it, how it votes,
and who lives there. Also covers a table comparing all municipalities.

## Requirements

### Requirement: Municipality overview names its legislators
The Overview tab of a selected city or town SHALL show its county, population,
area, and PVI. It SHALL also list, for each of the four offices, every
district that includes part of the municipality, with the district's
incumbent and party. When an office splits the municipality, each district
SHALL show its share of the municipality's population.

#### Scenario: Town in one district per office
- **WHEN** the user selects a town that lies entirely within one district of each office
- **THEN** the Overview lists one district and incumbent for each office, each marked as covering the whole town

#### Scenario: Boston
- **WHEN** the user selects Boston
- **THEN** the Overview lists the 16 State Representative districts with their incumbents and shares of Boston's population, followed by Boston's State Senate, Governor's Council, and U.S. House districts with their incumbents

### Requirement: How each office divides a municipality
The Districts tab SHALL show, for each office, every district that overlaps
the municipality. Each entry SHALL show the share of the municipality's
population in that district, the share of the district's population living
in the municipality, and the municipality's precincts in that district.
Choosing a district SHALL select it.

#### Scenario: State Representative districts for Boston
- **WHEN** the user opens Boston's Districts tab
- **THEN** the State Representative section lists the 16 districts, each with both population shares and the Boston ward and precinct numbers it contains

### Requirement: How a municipality votes
The Voting tab SHALL show the municipality's presidential results from 2012
on: Democratic and Republican votes, the Democratic two-party share, and the
PVI for each year that has one. It SHALL also show the latest result in each
of the municipality's districts and link to each district's full history. It
SHALL state that those results are district-wide, not results within the
municipality.

#### Scenario: Presidential trend
- **WHEN** the user opens the Voting tab for a town
- **THEN** a table shows the town's 2012, 2016, 2020, and 2024 presidential votes and Democratic share, and its PVI for 2016, 2020, and 2024

#### Scenario: Legislative results for a split city
- **WHEN** the user opens the Voting tab for a city split among several State Representative districts
- **THEN** each district's latest election appears with its candidates and percentages, labeled as a district-wide result, with a link that opens that district's Overview, where its election history is

### Requirement: Municipality demographics
The Demographics tab SHALL show the municipality's population, area, median
household income, median age, and the shares below poverty, with a college
degree, white working-class, minority, white, Black, Asian, and Hispanic,
labeled with the census year.

#### Scenario: Demographics tab
- **WHEN** the user opens a town's Demographics tab
- **THEN** each measure appears with its value and the census year is named

### Requirement: Precincts of a municipality
The Precincts tab SHALL list every precinct piece in the municipality, by ward
and precinct, with its four districts and its population. Choosing a precinct
SHALL select it.

#### Scenario: Unwarded town
- **WHEN** the user opens the Precincts tab of a town without wards
- **THEN** precincts are listed by number alone, with no ward column

### Requirement: Table of all municipalities
When the base layer is cities and towns and nothing is selected, the panel
SHALL show a table of all 351 municipalities with name, county, population,
PVI, and the number of State Representative districts that include part of
each. The table SHALL sort by any column, filter by name or county, show how
many rows match, and select a municipality when a row is chosen.

#### Scenario: Most divided municipalities
- **WHEN** the user sorts the municipality table by number of State Representative districts, most first
- **THEN** Boston appears first, with 16

#### Scenario: Filter by county
- **WHEN** the user types "Berkshire" into the filter
- **THEN** only Berkshire County municipalities remain, and the table shows how many matched
