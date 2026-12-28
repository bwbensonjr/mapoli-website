# Spec Delta

## RENAMED Requirements

- FROM: `### Requirement: One base layer and any number of overlays`
- TO: `### Requirement: One base layer and at most one overlay`

- FROM: `### Requirement: Base layer shading with a legend`
- TO: `### Requirement: Shading with a legend`

- FROM: `### Requirement: Base layer borders stand out`
- TO: `### Requirement: Shaded layer borders stand out`

## MODIFIED Requirements

### Requirement: One base layer and at most one overlay
The map SHALL draw exactly one base layer, chosen from the six layers. The
user SHALL be able to add at most one other layer as an overlay, chosen with
a single select labeled "Overlay". Its options are "None" and every layer
except the base layer, and it shows the chosen layer's name. The initial view
SHALL show State Representative districts as the base layer, shaded with map
colors, with no overlay.

#### Scenario: First visit
- **WHEN** a visitor opens the atlas with no view state in the URL
- **THEN** the map shows State Representative districts in map colors, the shading control reads "Map colors", and the overlay control reads "None"

#### Scenario: Adding an overlay
- **WHEN** the base layer is State Senate, nothing is selected, and the user chooses State Representative in the overlay control
- **THEN** the overlay control reads "State Representative", State Representative boundaries are drawn as outlines over the shaded Senate districts, and clicks still select Senate districts

#### Scenario: Changing the overlay
- **WHEN** the cities and towns overlay is on and the user chooses Precincts in the overlay control
- **THEN** the cities and towns outlines are removed, precinct outlines are drawn, and the control reads "Precincts"

#### Scenario: Base layer cannot also be an overlay
- **WHEN** the user makes cities and towns the base layer while the cities and towns overlay is on
- **THEN** the overlay is set to "None", and cities and towns is not offered in the overlay control until the base layer changes

### Requirement: Shading with a legend
The shaded layer SHALL be shaded with map colors by default. Every layer SHALL
also offer shading by PVI, on a diverging blue-to-red scale that saturates at
40 points and keeps distinct shades from 15 to 40.
When the shaded layer is a district layer, it SHALL also offer shading by the
incumbent's party. A legend SHALL label the active scale and "no data".
Legend colors SHALL be as translucent as the map's fills.

#### Scenario: Party shading for districts only
- **WHEN** the shaded layer is cities and towns
- **THEN** shading by party is not offered, because towns have no incumbent

#### Scenario: Party shading follows the shaded layer
- **WHEN** the base layer is cities and towns, the overlay is State Senate, and the overlay is shaded
- **THEN** shading by party is offered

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
- **WHEN** the shaded layer is shaded by PVI
- **THEN** the legend's ramp is as light as the map's fills, so a district's shade can be found on the ramp by eye

### Requirement: Unavailable shading falls back to map colors
When the requested shading is not offered for the shaded layer, such as party
shading in a URL or left over from a district layer, the map SHALL use map
colors.

#### Scenario: Unavailable shading in a URL
- **WHEN** a URL asks for party shading with cities and towns as the base layer and no overlay
- **THEN** the map is shaded with map colors

#### Scenario: Shading moves to a layer without party
- **WHEN** the base layer is State Senate shaded by party, the overlay is cities and towns, and the shading moves to the overlay
- **THEN** the towns are shaded with map colors, and the shading control reads "Map colors"

### Requirement: Shaded layer borders stand out
The shaded layer SHALL draw the border of every feature as a dark line, heavy
enough to follow under any shading, and heavier as the map zooms in. The
outlines of the unshaded layer, the selection outline, and the hover
highlight SHALL still stand out above it.

#### Scenario: Borders under PVI shading
- **WHEN** neighboring districts have nearly the same PVI shade
- **THEN** the border between them is still easy to see

### Requirement: Hovering shows a summary
Hovering over a feature of the shaded layer SHALL highlight it and show a
tooltip with its name and the value used for shading. For districts, the
tooltip SHALL also show the incumbent's name and party.

#### Scenario: Hover a State Senate district
- **WHEN** the pointer moves over a Senate district while Senate districts are the shaded layer and shading is by PVI
- **THEN** the district is highlighted and a tooltip shows its name, incumbent, party, and PVI

#### Scenario: Hover a town in the shaded overlay
- **WHEN** the base layer is State Senate, the overlay is cities and towns, and the overlay is shaded
- **THEN** hovering over Lowell highlights Lowell and shows its name and the shading value

### Requirement: Labels that fit
The map SHALL label the shaded layer's features with their short names, such
as "10th Suffolk" or "Lowell". It SHALL show a label only at zoom levels where
the label fits inside its feature without overlapping other labels.

#### Scenario: Statewide view of State Representative districts
- **WHEN** the map shows the whole state with State Representative districts as the shaded layer
- **THEN** labels are shown only for districts large enough to hold them, and more labels appear as the user zooms in

#### Scenario: Labels follow the shading
- **WHEN** the base layer is State Senate, the overlay is cities and towns, and the shading moves to the overlay
- **THEN** town names are shown as labels and Senate district names are not

## ADDED Requirements

### Requirement: Shading applies to the base layer or the overlay
A "Shade" control SHALL let the user shade either the base layer or the
overlay. The shaded layer SHALL be drawn filled, respond to hover and clicks,
and carry the labels. The other layer SHALL be drawn as outlines that ignore
the pointer. With no overlay, the base layer SHALL be shaded and the Shade
control SHALL be disabled.

#### Scenario: Shading the overlay
- **WHEN** the base layer is State Senate, the overlay is cities and towns, and the user sets Shade to the overlay
- **THEN** towns are filled with the current shading, Senate districts are drawn as outlines over them, and clicking the map selects a town

#### Scenario: Shading back on the base layer
- **WHEN** the overlay is shaded and the user sets Shade back to the base layer
- **THEN** the base layer is filled and clickable again, and the overlay is drawn as outlines

#### Scenario: No overlay
- **WHEN** the overlay control reads "None"
- **THEN** the base layer is shaded and the Shade control is disabled

#### Scenario: Removing the shaded overlay
- **WHEN** the overlay is shaded and the user sets the overlay to "None"
- **THEN** the base layer is shaded and clickable again

### Requirement: Selecting a district shades the overlay
While a district is selected and an overlay is on, the map SHALL shade the
overlay, and the Shade control SHALL show the overlay. When the selection is
cleared or a feature that is not a district is selected, the shaded layer
SHALL return to the user's Shade setting. If the user picks the base layer
in the Shade control during the switch, that choice SHALL hold until the
selection changes. The switch SHALL NOT change the Shade setting in the URL.

#### Scenario: Zooming to a district's detail
- **WHEN** the base layer is State Senate, the overlay is precincts, Shade is set to the base layer, and the user selects First Middlesex
- **THEN** the map zooms to First Middlesex, its precincts are shaded, and Senate districts are drawn as outlines

#### Scenario: Clearing the district
- **WHEN** the shading moved to the overlay because a district was selected, and the user presses Escape
- **THEN** the base layer is shaded again and the Shade control shows the base layer

#### Scenario: No overlay to switch to
- **WHEN** no overlay is on and the user selects a district
- **THEN** the base layer stays shaded

#### Scenario: Selecting a town
- **WHEN** the base layer is State Senate, the overlay is precincts, Shade is set to the base layer, and the user selects Lowell
- **THEN** the Senate districts stay shaded

#### Scenario: Shared link keeps the user's setting
- **WHEN** the shading moved to the overlay because a district was selected, and the user copies the URL
- **THEN** the URL does not record overlay shading, and opening it selects the district and shades the overlay again by the same rule

#### Scenario: Shade changed during the switch
- **WHEN** the shading moved to the overlay because a district was selected, and the user sets Shade to the base layer
- **THEN** the base layer is shaded until the selection changes
