# Proposal

## Why

The overlays control is a menu of checkboxes whose button reads only
"Overlays (n)", so it never says which layer is drawn, and stacking several
outline layers is rarely clearer than one. Shading is also tied to the base
layer. That means a user who selects a State Senate district can't see the
PVI of the towns or precincts inside it, even with those layers overlaid.

## What Changes

- **BREAKING** The overlays control becomes a single select labeled "Overlay".
  Its options are "None" and every layer except the base layer, and the
  control shows the chosen layer's name. Only one overlay can be on at a time.
- **BREAKING** The URL parameter `overlays=a,b` is replaced by
  `overlay=<layer>`. The site has no users yet, so old links are not
  supported. A value that is not a layer that can be overlaid, such as an
  unknown name or the base layer itself, does not fall back silently. The
  atlas shows an error that names the value, draws no overlay, and applies the
  rest of the view.
- A new "Shade" control picks which geometry is shaded: the base layer or the
  overlay. The shaded layer is filled. It also takes hover tooltips, clicks,
  and labels. The other layer is drawn as outlines. The control is disabled
  when there is no overlay. Shading choices, such as party shading for
  district layers only, follow the shaded layer. The choice is kept in the URL
  as `shade-on=overlay`, and the default (base) is left out.
- When a district is selected while an overlay is on, the shading moves to
  the overlay for as long as that district stays selected. Selecting a
  district already zooms the map to it. When the selection is cleared, or a
  non-district feature is selected, the shading returns to whatever the
  user's Shade setting says. This automatic switch is not written to the URL.
- The panel's overview table, shown when nothing is selected, stays the base
  layer's table.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `map-explorer`: one overlay instead of any number. The overlay is chosen
  with a select that shows its setting. Shading can apply to the base layer
  or the overlay. Interaction and labels follow the shaded layer. Selecting a
  district moves the shading to the overlay. The first-visit scenario reads
  "Overlay: None".
- `atlas-navigation`: the URL records one overlay (`overlay=`) and the shaded
  layer (`shade-on=`). An invalid overlay value is reported as an error.
  History scenarios refer to overlay changes in the singular.

## Impact

- `src/lib/state/view.ts`, `src/lib/state/store.svelte.ts`: `ViewState`
  changes from `overlays: LayerId[]` to `overlay: LayerId | null`, adds
  `shadeOn: "base" | "overlay"`, and records an invalid overlay value. URL
  parse and serialize change.
- `src/lib/map/LayerControls.svelte`: replace the overlays checkbox menu and
  its popup positioning code with an Overlay select, and add a Shade select.
- `src/lib/map/MapView.svelte`, `src/lib/map/Legend.svelte`: draw the shaded
  layer, which may be the overlay, as the filled, interactive, labeled layer,
  and draw the other layer as outlines. Use the effective shaded layer and
  shading.
- `src/lib/panel/Panel.svelte` or the map: show the invalid-overlay error.
- Tests: `src/lib/state/view.test.ts`, `src/App.test.ts`.
- No data, pipeline, or contract changes.
