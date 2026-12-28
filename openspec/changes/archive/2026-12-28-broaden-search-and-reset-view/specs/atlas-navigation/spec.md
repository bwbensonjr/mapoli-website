## MODIFIED Requirements

### Requirement: Search by name
A search box SHALL match all 351 cities and towns, all 217 current districts,
every incumbent, and every former member of a current district by name.
Matching SHALL ignore case and punctuation, SHALL match the start of any word,
and SHALL treat ordinal words and numerals as equal, so "1st" matches "First".
Each result SHALL show its name, its type, and, for districts, the incumbent.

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

## ADDED Requirements

### Requirement: Search finds former members
Search SHALL list a result for each current district a person won in the
past, besides any seat they hold now. The result SHALL name the person, the
office, the district, the years of the first and last elections they won
there, and whether those wins were under earlier boundaries. Choosing it
SHALL select the current district. A sitting incumbent's results SHALL come
before their former seats.

#### Scenario: Senator who was a State Representative
- **WHEN** the user types "Eldridge"
- **THEN** the results show James B. Eldridge as State Senator for Middlesex and Worcester, followed by James B. Eldridge as former State Representative for the 37th Middlesex, won 2002 to 2006 under earlier boundaries

#### Scenario: Choosing a former seat
- **WHEN** the user chooses the 37th Middlesex result for James B. Eldridge
- **THEN** the current 37th Middlesex State Representative district is selected and the panel shows its current incumbent

#### Scenario: Incumbent is not listed as a former member of the same seat
- **WHEN** the user types the name of an incumbent who has won the same seat several times
- **THEN** that seat appears once, as their current seat

#### Scenario: Former member under current boundaries
- **WHEN** a former member last won a district in an election held under the current boundaries
- **THEN** the result gives the years they won it and does not say the boundaries were earlier

### Requirement: Search lists the districts that contain a town
When the query matches a city or town's whole name, search SHALL list, after
the town, every current district that contains all or part of it, grouped by
office in the order State Representative, State Senate, Governor's Council,
U.S. House. Each SHALL show its office, its incumbent, and whether it
contains all or part of the town. These results SHALL NOT be cut off by the
result limit.

#### Scenario: Watertown
- **WHEN** the user types "Watertown"
- **THEN** Watertown appears first, followed by each State Representative, State Senate, Governor's Council, and U.S. House district that contains part or all of Watertown, each labeled with its office, incumbent, and "all of Watertown" or "part of Watertown"

#### Scenario: Partial town name does not list districts
- **WHEN** the user types "water"
- **THEN** Watertown and the other matching towns appear, and the districts that contain Watertown are not listed because of Watertown

#### Scenario: Large city
- **WHEN** the user types "Boston"
- **THEN** every district that contains part of Boston is listed, and the user can scroll to and choose each one with the mouse or the arrow keys

#### Scenario: A district matched both ways
- **WHEN** a district matches the query by its own name and also contains the named town
- **THEN** it appears once, at its higher-ranked position

### Requirement: The page title restores the default view
The page title in the header SHALL be a link. Activating it SHALL clear the
selection, restore the default base layer, overlay, shading, shaded layer,
label placement, fill opacity, and tab, clear the URL's view state, and fit
the map to the whole state. When the view changes, this SHALL add one
history entry, so Back returns to the view before it.

#### Scenario: Returning to the start
- **WHEN** First Middlesex State Senate is selected, the base layer is State Senate, the precinct overlay is on, the opacity is 70%, and the user clicks the page title
- **THEN** nothing is selected, the map shows State Representative districts in map colors with no overlay at the default opacity, the map shows the whole state, and the URL has no view state

#### Scenario: Back after returning to the start
- **WHEN** the user clicks the page title and then presses Back
- **THEN** the previous selection, layers, and tab are restored

#### Scenario: Title clicked at the default view
- **WHEN** the view is already the default and the map is zoomed in on Cape Cod, and the user clicks the page title
- **THEN** the map fits the whole state and no history entry is added

#### Scenario: Opening the title in a new tab
- **WHEN** the user opens the page title link in a new tab
- **THEN** the new tab opens the atlas at the default view
