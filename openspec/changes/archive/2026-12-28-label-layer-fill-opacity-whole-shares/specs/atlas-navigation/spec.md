# Spec Delta

## MODIFIED Requirements

### Requirement: The view is kept in the URL
The URL fragment SHALL record the selected feature's identifier, the base
layer, the overlay, the shading, the user's choice of shaded layer, the
label placement, the fill opacity, and the open tab. Opening a URL SHALL
restore that view and fit the map to the selected feature, or to the whole
state when nothing is selected. The fragment SHALL NOT record the map's pan
and zoom.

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

### Requirement: Back and forward follow selections
Each change of the selected feature SHALL add a browser history entry, so Back
returns to the previous selection. Changes to the base layer, overlay,
shading, shaded layer, label placement, fill opacity, or tab SHALL update the
current entry without adding a new one.

#### Scenario: Back after two selections
- **WHEN** the user selects Boston, then selects Tenth Suffolk, then presses Back
- **THEN** Boston is selected again, with the layers and tab it had before

#### Scenario: Toggling overlays
- **WHEN** the user changes the overlay three times and then presses Back
- **THEN** the atlas returns to the previous selection instead of stepping through the overlay changes

#### Scenario: Dragging the opacity slider
- **WHEN** the user drags the fill opacity slider through several steps and then presses Back
- **THEN** the atlas returns to the previous selection instead of stepping through the opacity values
