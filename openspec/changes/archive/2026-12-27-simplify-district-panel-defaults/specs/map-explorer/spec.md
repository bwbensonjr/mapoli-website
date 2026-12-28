## MODIFIED Requirements

### Requirement: One base layer and any number of overlays
The map SHALL draw exactly one base layer, chosen from the six layers, as
filled, clickable features. The user SHALL be able to add any of the other
layers as overlays, drawn as outlines on top that do not respond to clicks.
The initial view SHALL show State Representative districts as the base layer,
shaded with map colors, with no overlays.

#### Scenario: First visit
- **WHEN** a visitor opens the atlas with no view state in the URL
- **THEN** the map shows State Representative districts in map colors, the shading control reads "Map colors", and the overlays control reads "Overlays (0)"

#### Scenario: Adding an overlay
- **WHEN** the base layer is State Senate and the user turns on the State Representative overlay
- **THEN** State Representative boundaries are drawn as outlines over the shaded Senate districts, and clicks still select Senate districts

#### Scenario: Base layer cannot also be an overlay
- **WHEN** the user makes cities and towns the base layer while the cities and towns overlay is on
- **THEN** the cities and towns overlay turns off and stays unavailable until the base layer changes

### Requirement: Base layer shading with a legend
The base layer SHALL be shaded with map colors by default. Every layer SHALL
also offer shading by PVI, on a diverging blue-to-red scale that saturates at
40 points and keeps distinct shades from 15 to 40.
District layers SHALL also offer shading by the incumbent's party. A legend
SHALL label the active scale, including a "no data" class.
The legend's colors SHALL be drawn as translucent as the map's fills, so each
legend color matches the shade it labels on the map.

#### Scenario: Party shading for districts only
- **WHEN** the base layer is cities and towns
- **THEN** shading by party is not offered, because towns have no incumbent

#### Scenario: Precinct without PVI
- **WHEN** a precinct has no PVI and the precinct layer is shaded by PVI
- **THEN** it is drawn in the legend's "no data" style

#### Scenario: Strong partisan lean
- **WHEN** a precinct's PVI is D+46
- **THEN** it has the same darkest blue as a D+40 precinct, and its tooltip and details still read "D+46"

#### Scenario: Boston precincts are told apart
- **WHEN** the precinct layer is shaded by PVI and the map shows Boston
- **THEN** precincts at D+15, D+25, and D+35 have visibly different shades of blue

#### Scenario: Legend matches the translucent map
- **WHEN** the base layer is shaded by PVI
- **THEN** the legend's ramp is as light as the map's fills, so a district's shade can be found on the ramp by eye

### Requirement: Data load failures are visible
If a data file fails to load, the atlas SHALL show an error message that names
what could not be loaded and offers a retry. It SHALL NOT show partial or empty
results as if they were complete. If basemap tiles fail, the data layers SHALL
still draw.

#### Scenario: Election history fails to load
- **WHEN** the election history file returns an error while a district's Overview tab is open
- **THEN** the Overview's Elections section shows an error with a retry button instead of an empty table

## ADDED Requirements

### Requirement: Unavailable shading falls back to map colors
When the requested shading is not offered for the base layer, such as party
shading in a URL or left over from a district layer, the map SHALL use map
colors.

#### Scenario: Unavailable shading in a URL
- **WHEN** a URL asks for party shading with cities and towns as the base layer
- **THEN** the map is shaded with map colors

### Requirement: PVI is shown as a label
Wherever the detail panel shows a district's, municipality's, or precinct's
PVI, it SHALL show the whole-number label, such as "D+5", "R+3", or "EVEN",
and SHALL NOT show the decimal PVI value beside it.

#### Scenario: District PVI
- **WHEN** the user selects a district whose PVI value is +4.87
- **THEN** its PVI reads "D+5", with no "(+4.87)"
