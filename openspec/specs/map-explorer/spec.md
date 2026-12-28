# map-explorer Specification

## Purpose

Defines the atlas's single page: a map with one base layer and at most one
overlay, either of which can be the shaded layer, plus a detail panel.
Selecting a feature on the map or anywhere else shows its details and keeps
the map and panel in sync.

## Requirements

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

### Requirement: PVI is shown as a label
Wherever the detail panel shows a district's, municipality's, or precinct's
PVI, it SHALL show the whole-number label, such as "D+5", "R+3", or "EVEN",
and SHALL NOT show the decimal PVI value beside it.

#### Scenario: District PVI
- **WHEN** the user selects a district whose PVI value is +4.87
- **THEN** its PVI reads "D+5", with no "(+4.87)"

### Requirement: Map colors tell neighbors apart
Map colors SHALL fill each feature with one of a small palette of soft colors,
chosen so that no two features that share a border have the same color. The
coloring SHALL be the same every time. The legend SHALL say that these colors
only separate neighbors and carry no meaning.

#### Scenario: Map colors
- **WHEN** the user shades State Representative districts with map colors
- **THEN** every district gets one of the palette colors, and no two districts that share a border have the same color

### Requirement: Shaded layer borders stand out
The shaded layer SHALL draw the border of every feature as a dark line, heavy
enough to follow under any shading, and heavier as the map zooms in. The
outlines of the unshaded layer, the selection outline, and the hover
highlight SHALL still stand out above it.

#### Scenario: Borders under PVI shading
- **WHEN** neighboring districts have nearly the same PVI shade
- **THEN** the border between them is still easy to see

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

### Requirement: Selecting a feature
Selecting a feature SHALL outline it on the map, fit the map to its bounds, and
show its details in the panel. A feature SHALL be selectable by clicking it,
from search, or from any table row. Escape or the panel's close button SHALL
clear the selection and return the panel to the base layer's overview table.

#### Scenario: Click a town
- **WHEN** the base layer is cities and towns and the user clicks Lowell
- **THEN** Lowell is outlined, the map zooms to Lowell, and the panel shows Lowell's details

#### Scenario: Clear the selection
- **WHEN** a feature is selected and the user presses Escape
- **THEN** the outline is removed and the panel shows the overview table for the base layer

### Requirement: Selection survives a base layer change
When the base layer changes, the selected feature SHALL stay outlined on the
map and stay in the detail panel until another feature is selected. Switching
the base layer while a feature is selected shows how that feature is divided
among the new layer's features.

#### Scenario: Boston's State Representative districts
- **WHEN** Boston is selected and the user switches the base layer to State Representative
- **THEN** Boston stays outlined over the shaded State Representative districts and the panel still shows Boston

### Requirement: Reset view shows the whole state
The map SHALL have a reset view button beside its zoom buttons. Pressing it
SHALL fit the map to the whole state. It SHALL NOT change the selection, the
layers, the shading, the label placement, the fill opacity, the open tab, the
URL, or the browser history. The button SHALL work from the keyboard and have
an accessible name.

#### Scenario: Zoomed in on a selection
- **WHEN** Lowell is selected, the map is zoomed to Lowell, and the user presses the reset view button
- **THEN** the map shows the whole state, Lowell stays selected and outlined, and the panel still shows Lowell

#### Scenario: Reset leaves the URL and history alone
- **WHEN** the user presses the reset view button
- **THEN** the URL is unchanged and pressing Back goes to the previous selection, not to the earlier map position

#### Scenario: Reset from the keyboard
- **WHEN** the reset view button has focus and the user presses Enter
- **THEN** the map shows the whole state, and a screen reader announces the button as showing all of Massachusetts

### Requirement: Tables and map highlight each other
Hovering over or focusing a row in a details or overview table that names a
feature SHALL highlight that feature on the map, even when it belongs to a
layer that is not shown.

#### Scenario: Hover an overlapping district
- **WHEN** the panel lists the State Representative districts in Boston and the user hovers over Tenth Suffolk
- **THEN** Tenth Suffolk is highlighted on the map

### Requirement: Precinct shapes load on demand
The atlas SHALL NOT download precinct shapes until the precinct layer is first
shown, as the base layer or an overlay, or a precinct is selected. While they
load, the rest of the map SHALL stay usable and a loading indicator SHALL show.

#### Scenario: Initial load
- **WHEN** a visitor opens the atlas with the default view
- **THEN** no precinct shapes are downloaded

#### Scenario: Turning on precincts
- **WHEN** the user turns on the precinct overlay for the first time
- **THEN** a loading indicator shows until the precinct outlines are drawn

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

### Requirement: Map and panel layout
On screens at least 768 pixels wide, the map and detail panel SHALL appear side
by side. On narrower screens, the panel SHALL appear below the map. Both
layouts SHALL work without horizontal scrolling.

#### Scenario: Phone-sized screen
- **WHEN** the atlas is opened on a screen 375 pixels wide
- **THEN** the map fills the width above the detail panel, and every tab and table can be read without scrolling sideways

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

### Requirement: Data sources and freshness are shown
The atlas SHALL credit its data sources (ma-election-db, the U.S. Census
American Community Survey, MassGIS geometry, the MassGIS geocoding service,
and the basemap provider). It SHALL also show the date of the latest
election in the data and the date the data was built, read from the
manifest.

#### Scenario: Visitor checks freshness
- **WHEN** a visitor opens the atlas's about or sources view
- **THEN** it lists the data sources and shows the latest election date and build date from the deployed manifest

#### Scenario: Geocoder credited
- **WHEN** a visitor opens the sources view
- **THEN** it credits the MassGIS geocoding service for address search and says that address text is sent to it

### Requirement: Data load failures are visible
If a data file fails to load, the atlas SHALL show an error message that names
what could not be loaded and offers a retry. It SHALL NOT show partial or empty
results as if they were complete. If basemap tiles fail, the data layers SHALL
still draw.

#### Scenario: Election history fails to load
- **WHEN** the election history file returns an error while a district's Overview tab is open
- **THEN** the Overview's Elections section shows an error with a retry button instead of an empty table
