# address-lookup Specification

## Purpose

Lets a visitor type a Massachusetts street address, see it pinned on the map,
and see the city or town, precinct, and legislative and congressional
districts that contain it, with their incumbents.

## Requirements

### Requirement: Search suggests street addresses
When the search query starts with a house number followed by at least three
letters of a street name, the search box SHALL show up to five Massachusetts
address suggestions in their own "Addresses" group, after the town,
district, and legislator results. An ordinal such as "1st" or "10th" SHALL
NOT count as a house number.

#### Scenario: Typing a street address
- **WHEN** the user types "1 ashburton pl"
- **THEN** an "Addresses" group lists "1 Ashburton Pl, Boston, MA 02108" among its suggestions, below any name results

#### Scenario: Ordinal district name is not an address
- **WHEN** the user types "1st suffolk"
- **THEN** no address suggestions are requested or shown, and the First Suffolk districts are listed as before

#### Scenario: House number alone
- **WHEN** the user types "12 ma"
- **THEN** no address suggestions are requested, because fewer than three letters of a street name have been typed

#### Scenario: Name results come first
- **WHEN** the user types "10 main st" and the query also matches names
- **THEN** the name results are listed first and the address suggestions follow them

### Requirement: Address suggestions are readable and distinct
Address suggestions SHALL be shown in title case with the town and ZIP code.
Suggestions that differ only by apartment or unit number SHALL be shown
once, without the unit. Each SHALL be labeled as an address.

#### Scenario: Building with many units
- **WHEN** the geocoder returns "1 ASHBURTON PL, #12, BOSTON, MA, 02108" and "1 ASHBURTON PL, #17, BOSTON, MA, 02108"
- **THEN** one suggestion reads "1 Ashburton Pl, Boston, MA 02108"

### Requirement: Address suggestions follow the combobox keys
Address suggestions SHALL be part of the same result list as name results,
so the arrow keys move through both groups, Enter chooses the highlighted
suggestion, and Escape closes the list. The announced result count SHALL
include the address suggestions once they arrive.

#### Scenario: Choosing an address from the keyboard
- **WHEN** the user types an address, presses the down arrow until an address suggestion is highlighted, and presses Enter
- **THEN** that address is located

### Requirement: Enter locates a typed address
If the query looks like an address and the user presses Enter while no
result is highlighted and no name result matches, the atlas SHALL locate the
geocoder's best match for the typed text, including when its suggestions
have not yet arrived.

#### Scenario: Typing quickly and pressing Enter
- **WHEN** the user types "24 beacon st boston" and presses Enter before any suggestions appear
- **THEN** the atlas locates 24 Beacon St, Boston

### Requirement: Locating an address pins it on the map
Locating an address SHALL place a pin at its point, fit the map to a street
level view around it, and close the search results. It SHALL NOT change the
base layer, overlay, shading, labels, or opacity. The pin SHALL have an
accessible name that gives the address.

#### Scenario: Pin and zoom
- **WHEN** the base layer is State Senate and the user locates 1 Ashburton Pl, Boston
- **THEN** a pin is drawn at the State House, the map shows the surrounding streets, and State Senate districts are still the shaded base layer

### Requirement: The panel lists what contains the address
After an address is located and while nothing is selected, the panel SHALL
show the address and list, in order, its city or town, its ward and
precinct, and its State Representative, State Senate, Governor's Council,
and U.S. House districts. Each district row SHALL name its incumbent and
party. Choosing a row SHALL select that feature.

#### Scenario: The State House
- **WHEN** the user locates 1 Ashburton Pl, Boston
- **THEN** the panel shows "1 Ashburton Pl, Boston, MA 02108", then Boston, its ward and precinct, and the State Representative, State Senate, Governor's Council, and U.S. House districts that contain it, each with its incumbent

#### Scenario: Choosing a district from the address
- **WHEN** the address panel is showing and the user chooses its State Senate row
- **THEN** that Senate district is selected and the pin stays on the map

#### Scenario: Precinct still loading
- **WHEN** an address is located before the precinct shapes have loaded
- **THEN** the town and districts are listed at once, and the precinct row shows a loading indicator until it can be filled in

### Requirement: Districts are found from the published shapes
The town, precinct, and districts SHALL be the features of each layer whose
shape contains the located point, so the panel always agrees with the map.
The geocoder SHALL be used only to turn the address into a point.

#### Scenario: Panel matches the map
- **WHEN** an address is located and the user turns on each district layer in turn
- **THEN** the pin lies inside the district the panel lists for that office

### Requirement: Addresses near a boundary are flagged
When the located point is within 75 meters of the boundary of its town or of
any district the panel lists, the panel SHALL say the address is near a
boundary, name the layers involved, and link to the Secretary of the
Commonwealth's official lookup of a voter's districts.

#### Scenario: House across from a district line
- **WHEN** the user locates an address 30 meters from the line between two State Representative districts
- **THEN** the panel lists the district that contains the pin and says the address is near a State Representative boundary, with a link to the official lookup

#### Scenario: Address far from any line
- **WHEN** the located point is more than 75 meters from every listed boundary
- **THEN** no boundary note is shown

### Requirement: The pin can be cleared
The address panel SHALL have a button with an accessible name that removes
the pin. Removing it SHALL return the panel to the base layer's overview
table and add a history entry. Locating another address SHALL replace the
pin.

#### Scenario: Clearing the pin
- **WHEN** the address panel is showing and the user presses its clear button
- **THEN** the pin is removed, the panel shows the base layer's overview table, and Back brings the pin back

#### Scenario: Escape with a district selected
- **WHEN** an address is pinned, one of its districts is selected, and the user presses Escape
- **THEN** the selection is cleared, the pin stays, and the panel shows the address panel again

### Requirement: The way back to the address is offered
While a pin is on the map and a feature is selected, the panel SHALL offer a
link back to the address panel. Following it SHALL clear the selection.

#### Scenario: Returning from a district
- **WHEN** an address is pinned, the user has chosen its U.S. House district, and the user follows the link back to the address
- **THEN** nothing is selected and the panel shows the address panel

### Requirement: Locating failures are explained
The atlas SHALL explain, in the search results or the panel, when no address
matches the query, when the matched point is not inside any Massachusetts
city or town, and when the geocoder cannot be reached. When the geocoder
cannot be reached, name results SHALL still be shown.

#### Scenario: No matching address
- **WHEN** the user types "99999 nowhere rd" and the geocoder returns no suggestions
- **THEN** the Addresses group says no matching Massachusetts address was found

#### Scenario: Point outside the state
- **WHEN** a located point is not inside any of the 351 cities and towns
- **THEN** no pin is kept and the atlas says the address is not inside a Massachusetts city or town

#### Scenario: Geocoder down
- **WHEN** the geocoding service returns an error or does not answer within 8 seconds
- **THEN** the Addresses group says address search is unavailable right now, and name results are still listed and choosable

### Requirement: Only address-like queries leave the site
The atlas SHALL send search text to the geocoding service only when the
query looks like an address, and SHALL wait until the user pauses typing
before each request. It SHALL NOT store the street address text in the URL,
in browser storage, or in history state.

#### Scenario: Searching a legislator's name
- **WHEN** the user types "Eldridge"
- **THEN** no request is made to the geocoding service

#### Scenario: Typing an address
- **WHEN** the user types "24 beacon st" at a normal typing speed
- **THEN** the geocoding service receives far fewer requests than the number of keystrokes, and none for the text before the query looked like an address
