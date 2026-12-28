# Spec Delta

## MODIFIED Requirements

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
