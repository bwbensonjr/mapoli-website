# district-details Specification

## Purpose

Defines what the atlas shows about legislative districts. Covers the tabbed
details of a selected district and the office-wide table that compares all
districts of an office, which replaces the office pages on mapoli.us.

## Requirements

### Requirement: District overview
The Overview tab of a selected district SHALL show:

- its short and full names and its office
- the incumbent's name, party, and home city or town, and the date of the election they last won
- its PVI and PVI history
- its current summary, with that summary's effective date
- its population and area
- how many cities, towns, and precincts it contains

#### Scenario: Overview of a State Representative district
- **WHEN** the user selects Tenth Suffolk
- **THEN** the Overview tab shows "10th Suffolk", "Tenth Suffolk", State Representative, the incumbent with party and home town, the PVI label and value, the PVI history, the summary and its date, the population, the area, and the town and precinct counts

### Requirement: Candidates are named with party and home town
Wherever the atlas names a candidate or incumbent next to their party, it
SHALL write the name followed by the party abbreviation and home city or
town in parentheses, as "Thomas M. Stanley (D-Waltham)", or "(D)" alone when
the home town is unknown. Abbreviations SHALL follow ma-election-db: D, R, U
(unenrolled), L, GR, and NL, with other parties written in full. The party
SHALL NOT be shown in party colors.

#### Scenario: An incumbent in the district overview
- **WHEN** the user selects Tenth Suffolk
- **THEN** the incumbent reads "William MacGregor (D-Boston)", in the same color as the surrounding text

#### Scenario: Candidates in the election history
- **WHEN** the Elections tab lists a Democrat, a Republican, and an unenrolled candidate
- **THEN** each reads as name, then party abbreviation and home town in parentheses, such as "(R-Lowell)" or "(U-Dracut)"

### Requirement: District election history
The Elections tab SHALL list every election for the district, newest first,
with its date, a special-election marker, and the Democratic, Republican, and
third-party candidates with their vote percentages. The winner SHALL be
emphasized. Elections held under earlier boundaries SHALL be set apart from
those held under the current boundaries, with a note that the district's
boundaries changed.

#### Scenario: History across redistricting
- **WHEN** the Elections tab is opened for a district with elections from 1992 to 2026
- **THEN** the 2022–2026 elections appear first, followed by a note that earlier elections used different boundaries, and then the earlier elections

#### Scenario: Uncontested race
- **WHEN** an election had a Democratic candidate and no Republican or third-party candidate
- **THEN** the Republican and third-party cells for that election are blank

### Requirement: District demographics
The Demographics tab SHALL show the district's population, area, density type,
median household income, median age, and the shares below poverty, with a
college degree, white working-class, minority, white, Black, Asian, and
Hispanic, labeled with the census year.

#### Scenario: Demographics tab
- **WHEN** the user opens the Demographics tab of a Senate district
- **THEN** each measure appears with its value and the tab names the census year it comes from

### Requirement: Cities, towns, and precincts in a district
The Places tab SHALL list each city or town that overlaps the district. Each
entry SHALL show the share of the district's population living there, the
share of the town's population in the district, whether the whole town is
included, and the town's precincts that fall in the district.

#### Scenario: District that splits a city
- **WHEN** the user opens the Places tab of a State Representative district that covers part of Lowell
- **THEN** Lowell is listed as partly included, with the Lowell precincts in the district and both population shares

### Requirement: Other offices' districts that overlap
The Overlaps tab SHALL list, for each of the other three offices, the
districts that overlap the selected district. Each entry SHALL show the
incumbent, the shared population as a share of each district, and whether one
district lies entirely inside the other.

#### Scenario: State Representative districts in a Senate district
- **WHEN** the user opens the Overlaps tab of First Middlesex State Senate
- **THEN** it lists every overlapping State Representative district, Governor's Council district, and U.S. House district, each with its incumbent and population shares

### Requirement: Office-wide district table
When the base layer is a district layer and nothing is selected, the panel
SHALL show a table of all of that office's districts. A political view SHALL
show district, incumbent, party, home town, the winner's vote share in the
latest election, and PVI. A demographic view SHALL show area, density type,
and the share measures from the Demographics tab.

#### Scenario: State Representative overview
- **WHEN** the base layer is State Representative and nothing is selected
- **THEN** the panel shows all 160 districts in district order, in the political view

#### Scenario: Switch to the demographic view
- **WHEN** the user switches the office table to its demographic view
- **THEN** the same districts show area, density type, and the demographic shares

### Requirement: Sorting, filtering, and choosing rows
The office table SHALL sort by any column in either direction, and SHALL
filter rows by text that matches the district, incumbent, party, or home town.
It SHALL show how many rows match. Choosing a row SHALL select that district.

#### Scenario: Most Republican-leaning districts
- **WHEN** the user sorts the State Senate table by PVI, from most Republican-leaning to least
- **THEN** the districts with the most negative PVI come first

#### Scenario: Filter by county name
- **WHEN** the user types "Suffolk" into the State Representative table's filter
- **THEN** only districts whose name, incumbent, party, or home town contains "Suffolk" remain, and the table shows how many matched

#### Scenario: Choose a row
- **WHEN** the user chooses the row for Third Berkshire
- **THEN** Third Berkshire is selected on the map and its details open in the panel
