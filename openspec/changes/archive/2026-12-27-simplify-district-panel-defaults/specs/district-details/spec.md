## MODIFIED Requirements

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

## ADDED Requirements

### Requirement: District tabs
A selected district's details SHALL have the tabs Overview, PVI history,
Demographics, Municipalities, and Overlaps, in that order. There SHALL be no
separate Elections tab, and a URL that names an unknown tab SHALL open the
Overview.

#### Scenario: Old Elections link
- **WHEN** a visitor opens a URL for Tenth Suffolk with `tab=elections`
- **THEN** the Overview tab is open, showing the district's elections under its Summary

### Requirement: District PVI history
The PVI history tab of a selected district SHALL list the PVI series
ma-election-db has for the district, one row per year with the year, the PVI
label, and whether the year used the current or the earlier boundaries. It
SHALL note that years before redistricting describe the district of the same
name under its earlier boundaries.

#### Scenario: PVI across redistricting
- **WHEN** the user opens the PVI history tab of Tenth Suffolk
- **THEN** it lists each year from 2008 with labels such as "D+25", marks 2022 and later as current boundaries and earlier years as pre-2021, and shows no decimal PVI values
