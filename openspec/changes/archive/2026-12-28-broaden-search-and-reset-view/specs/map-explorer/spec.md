## ADDED Requirements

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
