# district-details Specification

## Purpose

Defines what the atlas shows about legislative districts. Covers the tabbed
details of a selected district and the office-wide table that compares all
districts of an office, which replaces the office pages on mapoli.us.

## Requirements

### Requirement: District tabs
A selected district's details SHALL have the tabs Overview, PVI history,
Demographics, Municipalities, and Overlaps, in that order. There SHALL be no
separate Elections tab, and a URL that names an unknown tab SHALL open the
Overview.

#### Scenario: Old Elections link
- **WHEN** a visitor opens a URL for Tenth Suffolk with `tab=elections`
- **THEN** the Overview tab is open, showing the district's elections under its Summary

### Requirement: District overview
The Overview tab of a selected district SHALL show:

- its short and full names and its office
- the incumbent's name, party, and home city or town, and the date of the election they last won
- its PVI label
- its population and area
- how many cities, towns, and precincts it contains
- a Summary section with its current summary and that summary's effective date
- an Elections section, after the Summary, with the district's election history

#### Scenario: Overview of a State Representative district
- **WHEN** the user selects Tenth Suffolk
- **THEN** the Overview tab shows "10th Suffolk", "Tenth Suffolk", State Representative, the incumbent with party and home town, the PVI label, the population, the area, and the town and precinct counts, followed by the Summary with its date and then the Elections section

#### Scenario: PVI is not on the Overview as history
- **WHEN** the user opens the Overview tab of any district
- **THEN** it shows no PVI history table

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
- **WHEN** the Overview's Elections section lists a Democrat, a Republican, and an unenrolled candidate
- **THEN** each reads as name, then party abbreviation and home town in parentheses, such as "(R-Lowell)" or "(U-Dracut)"

### Requirement: Vote shares are whole percentages
Wherever the atlas shows a candidate's share of the vote, it SHALL show a
whole percentage with no decimal places, rounded to the nearest percent. A
share above 0 that rounds to 0 SHALL read "<1%", and a share below 100% that
rounds to 100 SHALL read ">99%". Population, demographic, and presidential
shares SHALL keep their current formats.

#### Scenario: Uncontested winner
- **WHEN** a candidate won with every vote
- **THEN** their share reads "100%", not "100.0%"

#### Scenario: Contested race
- **WHEN** the winner had 54.3% of the vote and the runner-up 45.7%
- **THEN** the shares read "54%" and "46%"

#### Scenario: Nearly unopposed
- **WHEN** the winner had 99.6% of the vote against a write-in with 0.4%
- **THEN** the shares read ">99%" and "<1%"

#### Scenario: Every place a vote share appears
- **WHEN** the user views a district's election history, a latest-election summary in a district or municipality overview, or the office table's winner share column
- **THEN** every candidate vote share is a whole percentage

#### Scenario: Sorting is not affected by rounding
- **WHEN** the office table is sorted by winner share and two winners show "62%" with shares of 62.4% and 61.8%
- **THEN** the 62.4% winner sorts above the 61.8% winner in descending order

### Requirement: District election history
The Elections section of the Overview tab SHALL list every election for the
district, newest first, with its date, a special-election marker, and the
Democratic, Republican, and third-party candidates with their vote
percentages. The winner SHALL be emphasized. Elections held under earlier
boundaries SHALL be set apart from those held under the current boundaries,
with a note that the district's boundaries changed.

#### Scenario: History across redistricting
- **WHEN** the Overview tab is opened for a district with elections from 1992 to 2026
- **THEN** its Elections section shows the 2022–2026 elections first, followed by a note that earlier elections used different boundaries, and then the earlier elections

#### Scenario: Uncontested race
- **WHEN** an election had a Democratic candidate and no Republican or third-party candidate
- **THEN** the Republican and third-party cells for that election are blank

### Requirement: District PVI history
The PVI history tab of a selected district SHALL list the PVI series
ma-election-db has for the district, one row per year with the year, the PVI
label, and whether the year used the current or the earlier boundaries. It
SHALL note that years before redistricting describe the district of the same
name under its earlier boundaries.

#### Scenario: PVI across redistricting
- **WHEN** the user opens the PVI history tab of Tenth Suffolk
- **THEN** it lists each year from 2008 with labels such as "D+25", marks 2022 and later as current boundaries and earlier years as pre-2021, and shows no decimal PVI values

### Requirement: District demographics
The Demographics tab SHALL show the district's population, area, density type,
median household income, median age, and the shares below poverty, with a
college degree, white working-class, minority, white, Black, Asian, and
Hispanic, labeled with the census year.

#### Scenario: Demographics tab
- **WHEN** the user opens the Demographics tab of a Senate district
- **THEN** each measure appears with its value and the tab names the census year it comes from

### Requirement: Cities, towns, and precincts in a district
The Municipalities tab SHALL show one table with a row for each city or town
that overlaps the district. Each row SHALL show the municipality, the share of
the district's population living there, the share of the municipality's
population in the district, written "All" when the whole municipality is in
the district, and the municipality's precincts that fall in the district. The
tab SHALL NOT repeat explanatory text for each municipality.

#### Scenario: District that splits a city
- **WHEN** the user opens the Municipalities tab of a State Representative district that covers part of Lowell
- **THEN** Lowell's row shows its share of the district, the percentage of Lowell in the district, and the Lowell precincts in the district

#### Scenario: Whole town in a district
- **WHEN** a town lies entirely inside the selected district
- **THEN** its row shows "All" as the share of the town in the district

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
