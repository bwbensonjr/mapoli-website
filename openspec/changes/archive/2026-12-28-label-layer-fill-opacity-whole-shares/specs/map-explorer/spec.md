# Spec Delta

## ADDED Requirements

### Requirement: Labels can go on the base layer or the overlay
A "Labels" control SHALL put the map labels on the shaded layer, the base
layer, or the overlay. Its options SHALL read "Shaded layer", the base
layer's name marked as the base, and the overlay's name marked as the
overlay. "Shaded layer" SHALL be the default. With no overlay, the labels
SHALL be on the base layer and the control SHALL be disabled.

#### Scenario: Labeling the outlined overlay
- **WHEN** the base layer is precincts shaded by PVI, the overlay is cities and towns, and the user sets Labels to cities and towns
- **THEN** town names are shown as labels, precinct names are not, and the precincts stay shaded and clickable

#### Scenario: Labeling the outlined base layer
- **WHEN** the base layer is State Senate, the overlay is precincts, the overlay is shaded, and the user sets Labels to State Senate
- **THEN** Senate district names are shown as labels over the shaded precincts

#### Scenario: Labels follow the shading by default
- **WHEN** Labels reads "Shaded layer" and the shading moves to the overlay because a district is selected
- **THEN** the overlay's features are labeled and the base layer's are not

#### Scenario: A fixed label layer ignores the shading switch
- **WHEN** Labels is set to the base layer, the overlay is precincts, and the user selects a State Senate district
- **THEN** the precincts are shaded, and the Senate district names stay as the labels

#### Scenario: No overlay
- **WHEN** the overlay control reads "None"
- **THEN** the base layer is labeled and the Labels control is disabled

#### Scenario: Removing the labeled overlay
- **WHEN** Labels is set to the overlay and the user sets the overlay to "None"
- **THEN** the base layer is labeled and the Labels control reads "Shaded layer" and is disabled

#### Scenario: Labels on an outlined layer do not take the pointer
- **WHEN** Labels is set to the outlined layer
- **THEN** hovering and clicking still act on the shaded layer's features under the labels

### Requirement: Fill opacity can be adjusted
A fill opacity slider SHALL set how opaque the shaded layer's fill is, from
10% to 90% in steps of 5%. Until the user moves it, each shading SHALL keep
its default opacity. Once set, the chosen opacity SHALL apply to every
shading. The legend SHALL follow the slider, and the selected feature's fill
SHALL stay lighter than its neighbors' at every setting.

#### Scenario: Default opacity
- **WHEN** a visitor opens the atlas with no opacity in the URL
- **THEN** PVI and party shadings are drawn at 45% opacity, map colors at 50%, and the slider shows the current shading's opacity

#### Scenario: More opaque shading
- **WHEN** the shaded layer is shaded by PVI and the user moves the slider to 80%
- **THEN** the fills are drawn at 80% opacity and the legend's ramp is as opaque as the fills

#### Scenario: Setting holds across shadings
- **WHEN** the user has set the slider to 30% and switches from PVI to map colors
- **THEN** the map colors are drawn at 30% opacity

#### Scenario: Selected feature at high opacity
- **WHEN** the slider is at 90% and the user selects a district on the shaded layer
- **THEN** the selected district's fill is clearly lighter than its neighbors' fills

#### Scenario: Outlines are unaffected
- **WHEN** the user moves the slider
- **THEN** the outlined layer, the selection outline, and the hover highlight look the same as before

## MODIFIED Requirements

### Requirement: Shading applies to the base layer or the overlay
A "Shade" control SHALL let the user shade either the base layer or the
overlay. The shaded layer SHALL be drawn filled and respond to hover and
clicks, and it SHALL carry the labels unless the Labels control puts them on
the other layer. The other layer SHALL be drawn as outlines that ignore the
pointer. With no overlay, the base layer SHALL be shaded and the Shade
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

### Requirement: Underlying geography shows through the shading
The map SHALL use a detailed street basemap that shows streets, place names,
water, and parks. At the default fill opacity, the shading SHALL be
translucent enough that these stay readable through every shading choice and
every color in it, including the darkest PVI and party fills. This SHALL NOT
be required above the default opacity, which the user raises by choice.

#### Scenario: Streets under a strongly shaded district
- **WHEN** the base layer is State Representative districts shaded by PVI at the default opacity and the user zooms to a D+40 district in Boston
- **THEN** the streets and neighborhood names under the district can still be read

#### Scenario: Water and parks under map colors
- **WHEN** the user shades cities and towns with map colors at the default opacity and views the coast
- **THEN** shorelines, ponds, and parks are visible through every town's fill

#### Scenario: Basemap credited on the map
- **WHEN** the map is shown
- **THEN** the map's attribution credits the basemap provider and its data contributors

### Requirement: Labels that fit
The map SHALL label the labeled layer's features with their short names, such
as "10th Suffolk" or "Lowell". The labeled layer is the one the Labels
control chooses. It SHALL show a label only at zoom levels where the label
fits inside its feature without overlapping other labels.

#### Scenario: Statewide view of State Representative districts
- **WHEN** the map shows the whole state with State Representative districts as the labeled layer
- **THEN** labels are shown only for districts large enough to hold them, and more labels appear as the user zooms in

#### Scenario: Labels follow the shading
- **WHEN** Labels reads "Shaded layer", the base layer is State Senate, the overlay is cities and towns, and the shading moves to the overlay
- **THEN** town names are shown as labels and Senate district names are not

### Requirement: Keyboard and screen reader access
Every control (search, layer, shading, and label choices, the fill opacity
slider, tabs, table sorting, and row selection) SHALL work from the keyboard
and have an accessible name. Every feature on the map SHALL also be reachable
through search or a table, so nothing is available only by clicking the map.

#### Scenario: Keyboard-only visitor
- **WHEN** a visitor uses only the keyboard
- **THEN** they can search for a town, open each of its tabs, and select one of its districts from a table

#### Scenario: Opacity from the keyboard
- **WHEN** the fill opacity slider has focus and the user presses the right arrow key
- **THEN** the opacity rises by 5% and the slider announces the new percentage
