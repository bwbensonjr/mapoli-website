# atlas-navigation Specification

## Purpose

Lets visitors find any town, district, or legislator by name, and keeps the
atlas's view in the URL so it can be shared, bookmarked, reloaded, and reached
with the browser's back and forward buttons.

## Requirements

### Requirement: Search by name
A search box SHALL match all 351 cities and towns, all 217 current districts,
and every incumbent by name. Matching SHALL ignore case and punctuation, SHALL
match the start of any word, and SHALL treat ordinal words and numerals as
equal, so "1st" matches "First". Each result SHALL show its name, its type,
and, for districts, the incumbent.

#### Scenario: Partial town name
- **WHEN** the user types "bost"
- **THEN** Boston appears first among the results, labeled as a city or town

#### Scenario: Ordinal written as a number
- **WHEN** the user types "1st suffolk"
- **THEN** the results include the First Suffolk State Representative district and the First Suffolk State Senate district, each labeled with its office and incumbent

#### Scenario: Legislator name
- **WHEN** the user types an incumbent's last name
- **THEN** the results include that legislator's district, labeled with the legislator's name

#### Scenario: No match
- **WHEN** the user types text that matches nothing
- **THEN** the results say there are no matches

### Requirement: Choosing a search result
Choosing a result SHALL select that feature without changing the base layer.
Results SHALL be navigable with the arrow keys. Enter SHALL choose the
highlighted result and Escape SHALL close the results.

#### Scenario: Who represents Lowell
- **WHEN** the base layer is State Representative and the user chooses Lowell from the results
- **THEN** Lowell is selected and outlined over the shaded State Representative districts, and the panel shows Lowell's details

### Requirement: Stable identifiers for features
Every feature SHALL have a stable identifier made of a layer slug and a feature
slug:

- layer slugs: `precinct`, `city-town`, `state-rep`, `state-senate`, `gov-council`, `us-house`
- district slugs: the same as the mapoli.us URLs
- town slugs: the lowercase name, hyphenated
- precinct slugs: the town slug, ward, and precinct, hyphenated

#### Scenario: District identifier matches mapoli.us
- **WHEN** the identifier for the Berkshire, Hampden, Franklin and Hampshire Senate district is formed
- **THEN** it is `state-senate/berkshire-hampden-franklin-and-hampshire`, the same slug as its mapoli.us page

#### Scenario: Precinct identifiers
- **WHEN** identifiers are formed for Boston Ward 6 Precinct 9 and for Abington Precinct 1, which has no ward
- **THEN** they are `precinct/boston-6-9` and `precinct/abington-1`

### Requirement: The view is kept in the URL
The URL fragment SHALL record the selected feature's identifier, the base
layer, the overlays, the shading, and the open tab. Opening a URL SHALL restore
that view and fit the map to the selected feature, or to the whole state when
nothing is selected. The fragment SHALL NOT record the map's pan and zoom.

#### Scenario: Sharing a view
- **WHEN** a user copies the URL while First Middlesex State Senate is selected, the base layer is State Representative, the town overlay is on, and the Overlaps tab is open
- **THEN** opening that URL in another browser shows the same selection, layers, shading, and tab

#### Scenario: Unknown feature in a URL
- **WHEN** a URL names a feature identifier that does not exist
- **THEN** the atlas says the feature was not found and applies the rest of the URL's view state

### Requirement: Back and forward follow selections
Each change of the selected feature SHALL add a browser history entry, so Back
returns to the previous selection. Changes to the base layer, overlays,
shading, or tab SHALL update the current entry without adding a new one.

#### Scenario: Back after two selections
- **WHEN** the user selects Boston, then selects Tenth Suffolk, then presses Back
- **THEN** Boston is selected again, with the layers and tab it had before

#### Scenario: Toggling overlays
- **WHEN** the user turns three overlays on and off and then presses Back
- **THEN** the atlas returns to the previous selection instead of stepping through the overlay changes
