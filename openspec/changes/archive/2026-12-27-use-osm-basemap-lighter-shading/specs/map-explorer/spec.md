# Spec Delta

## ADDED Requirements

### Requirement: Underlying geography shows through the shading
The map SHALL use a detailed street basemap that shows streets, place names,
water, and parks. The base layer shading SHALL be translucent enough that
these stay readable through every shading choice and every color in it,
including the darkest PVI and party fills.

#### Scenario: Streets under a strongly shaded district
- **WHEN** the base layer is State Representative districts shaded by PVI and the user zooms to a D+40 district in Boston
- **THEN** the streets and neighborhood names under the district can still be read

#### Scenario: Water and parks under map colors
- **WHEN** the user shades cities and towns with map colors and views the coast
- **THEN** shorelines, ponds, and parks are visible through every town's fill

#### Scenario: Basemap credited on the map
- **WHEN** the map is shown
- **THEN** the map's attribution credits the basemap provider and its data contributors

### Requirement: The selected feature shows its geography most clearly
The selected feature's fill SHALL be lighter than the fill of the features
around it, so the geography inside the selection is the easiest to read on
the map. The selection outline SHALL still mark the selected feature. When
the selection is cleared, its fill SHALL return to the normal shading.

#### Scenario: Selecting a district
- **WHEN** the user selects a State Senate district while Senate districts are the base layer
- **THEN** the district is outlined, its fill is lighter than its neighbors' fills, and its streets and towns are easy to read

#### Scenario: Selection on another layer
- **WHEN** the user selects a town while State Representative districts are the base layer
- **THEN** the town is outlined over the districts, and the districts' shading is unchanged

#### Scenario: Clearing the selection
- **WHEN** the user clears a selected district
- **THEN** the district's fill returns to the same shading as its neighbors

## MODIFIED Requirements

### Requirement: Base layer shading with a legend
The base layer SHALL be shaded by PVI by default, on a diverging blue-to-red
scale that saturates at 40 points either way and keeps distinct shades
between 15 and 40 points. District layers SHALL also
offer shading by the incumbent's party, and every layer SHALL offer map
colors. A legend SHALL label the active scale, including a "no data" class.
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
- **THEN** it has the same darkest blue as a D+40 precinct, and its exact PVI is still shown in its tooltip and details

#### Scenario: Boston precincts are told apart
- **WHEN** the precinct layer is shaded by PVI and the map shows Boston
- **THEN** precincts at D+15, D+25, and D+35 have visibly different shades of blue

#### Scenario: Legend matches the translucent map
- **WHEN** the base layer is shaded by PVI
- **THEN** the legend's ramp is as light as the map's fills, so a district's shade can be found on the ramp by eye
