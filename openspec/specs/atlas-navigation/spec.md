# atlas-navigation Specification

## Purpose

Lets visitors find any town, district, or legislator by name, and keeps the
atlas's view in the URL so it can be shared, bookmarked, reloaded, and reached
with the browser's back and forward buttons.

## Requirements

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

### Requirement: Choosing a search result
Choosing a result SHALL select that feature without changing the base layer.
Results SHALL be navigable with the arrow keys. Enter SHALL choose the
highlighted result and Escape SHALL close the results.

#### Scenario: Who represents Lowell
- **WHEN** the base layer is State Representative and the user chooses Lowell from the results
- **THEN** Lowell is selected and outlined over the shaded State Representative districts, and the panel shows Lowell's details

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
layer, the overlay, the shading, the user's choice of shaded layer, the
label placement, the fill opacity, the open tab, and the located address's
point. Opening a URL SHALL restore that view and fit the map to the selected
feature, or to the located point when nothing is selected, or to the whole
state when neither is set. The fragment SHALL NOT record the map's pan and
zoom.

#### Scenario: Sharing a view
- **WHEN** a user copies the URL while First Middlesex State Senate is selected, the base layer is State Representative, the town overlay is on, and the Overlaps tab is open
- **THEN** opening that URL in another browser shows the same selection, layers, shading, and tab

#### Scenario: Unknown feature in a URL
- **WHEN** a URL names a feature identifier that does not exist
- **THEN** the atlas says the feature was not found and applies the rest of the URL's view state

#### Scenario: Overlay and shaded layer in a URL
- **WHEN** the base layer is State Senate, the overlay is cities and towns, and the user shades the overlay
- **THEN** the URL records the overlay as `overlay=city-town` and the shaded layer as `shade-on=overlay`, and leaves both out when they are at their defaults

#### Scenario: Label placement in a URL
- **WHEN** the overlay is cities and towns and the user sets Labels to the overlay
- **THEN** the URL records `labels-on=overlay`, records `labels-on=base` for the base layer, and leaves it out for "Shaded layer"

#### Scenario: Fill opacity in a URL
- **WHEN** the user sets the fill opacity slider to 70%
- **THEN** the URL records `opacity=70`, and leaves it out until the slider is moved

#### Scenario: Invalid label or opacity values
- **WHEN** a URL has `labels-on=moon` or `opacity=300`
- **THEN** that value is ignored, the default label placement or opacity is used, and the rest of the URL's view state is applied

#### Scenario: Opacity between steps
- **WHEN** a URL has `opacity=72`
- **THEN** the fill opacity is set to the nearest step, 70%

#### Scenario: Label placement without an overlay
- **WHEN** a URL has `labels-on=overlay` and no overlay
- **THEN** the base layer is labeled and the URL written back leaves `labels-on` out

#### Scenario: Located address in a URL
- **WHEN** the user locates 1 Ashburton Pl, Boston
- **THEN** the URL records `at=42.35928,-71.06236`, the point rounded to five decimal places, and does not contain the street address

#### Scenario: Opening a shared address link
- **WHEN** a URL has `at=42.35928,-71.06236` and no selection
- **THEN** the map shows a pin at that point, fitted to a street level view, and the panel lists the town, precinct, and districts that contain it, headed "Pinned location in Boston" in place of the street address

#### Scenario: Invalid point in a URL
- **WHEN** a URL has `at=91,-71` or `at=boston`
- **THEN** the value is ignored, no pin is drawn, and the rest of the URL's view state is applied

#### Scenario: Point outside the state in a URL
- **WHEN** a URL's `at` point is not inside any Massachusetts city or town
- **THEN** no pin is drawn, the atlas says the location is not inside a Massachusetts city or town, and the rest of the URL's view state is applied

### Requirement: An invalid overlay in a URL is reported
When a URL's overlay value is not a layer that can be overlaid, such as an
unknown name or the base layer itself, the atlas SHALL say that the overlay
was not recognized and name the value. It SHALL draw no overlay and SHALL
apply the rest of the URL's view state.

#### Scenario: Unknown overlay name
- **WHEN** a URL has `overlay=moon`
- **THEN** the atlas says the overlay "moon" was not recognized, the overlay control reads "None", and the base layer, shading, selection, and tab from the URL are applied

#### Scenario: Overlay equal to the base layer
- **WHEN** a URL has `base=city-town&overlay=city-town`
- **THEN** the atlas says the overlay "city-town" was not recognized and draws cities and towns as the shaded base layer with no overlay

#### Scenario: Plural parameter is not read
- **WHEN** a URL has `overlays=city-town`
- **THEN** the parameter is ignored and no overlay is drawn

#### Scenario: Choosing an overlay clears the message
- **WHEN** the invalid-overlay message is showing and the user chooses an overlay or "None"
- **THEN** the message goes away

### Requirement: Back and forward follow selections
Each change of the selected feature, and each address located or pin
cleared, SHALL add a browser history entry, so Back returns to the previous
selection or pin. Changes to the base layer, overlay, shading, shaded layer,
label placement, fill opacity, or tab SHALL update the current entry without
adding a new one.

#### Scenario: Back after two selections
- **WHEN** the user selects Boston, then selects Tenth Suffolk, then presses Back
- **THEN** Boston is selected again, with the layers and tab it had before

#### Scenario: Toggling overlays
- **WHEN** the user changes the overlay three times and then presses Back
- **THEN** the atlas returns to the previous selection instead of stepping through the overlay changes

#### Scenario: Dragging the opacity slider
- **WHEN** the user drags the fill opacity slider through several steps and then presses Back
- **THEN** the atlas returns to the previous selection instead of stepping through the opacity values

#### Scenario: Back after locating an address
- **WHEN** Lowell is selected, the user locates an address in Worcester, and then presses Back
- **THEN** the pin is removed and Lowell is selected again
### Requirement: The page title restores the default view
The page title in the header SHALL be a link. Activating it SHALL clear the
selection and any located address's pin, restore the default base layer,
overlay, shading, shaded layer, label placement, fill opacity, and tab,
clear the URL's view state, and fit the map to the whole state. When the
view changes, this SHALL add one history entry, so Back returns to the view
before it.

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

#### Scenario: Title clears a pinned address
- **WHEN** an address is pinned and the user clicks the page title
- **THEN** the pin is removed and the URL has no `at` value
