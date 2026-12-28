# Design

## Context

The view state (`src/lib/state/view.ts`) holds `overlays: LayerId[]` and a
`shading` checked against the base layer only. `normalize` silently drops
invalid values. `MapView.svelte` builds one filled, interactive, labeled
GeoJSON layer from `app.view.base` on the `base` canvas pane. It draws every
overlay as a non-interactive outline on the `overlays` pane. `fillFor`,
`tooltip`, and `labelText` already work for any layer id, so the per-feature
styling is not tied to the base layer. Only the choice of which layer to build
is. The overlays control is a `<details>` menu of checkboxes with its own popup
positioning and close-on-outside-click code.

## Goals / Non-Goals

**Goals:**
- One place that decides which layer is shaded, from the stored view and the
  selection, used by the map, legend, and controls alike.
- The URL holds the user's choices only. The automatic switch on district
  selection is derived and never written.

**Non-Goals:**
- Shading both layers at once, or more than one overlay.
- Changing the panel: with nothing selected it still shows the base layer's
  overview table.
- Reading the old `overlays=` parameter.

## Decisions

### View state shape

`ViewState` becomes:

- `overlay: LayerId | null` (default `null`)
- `shadeOn: "base" | "overlay"` (default `"base"`)
- `overlayError: string | null`: the raw `overlay=` value when it was invalid.
  It is never serialized.

`parseFragment` reads `overlay`. If the value is not a layer, or equals the
base, it sets `overlay: null` and `overlayError` to that value. `normalize`
forces `shadeOn: "base"` when `overlay` is null. When the base layer changes to
the overlay's layer, it sets `overlay` to null with no error. `shade-on=overlay`
is written only when it is not the default, like the other parameters.

`sameView` compares serialized fragments, so it ignores `overlayError`. As a
result, `#commit` would skip `setOverlay(null)` while an error is showing, and
the error would not clear. `#commit` must also compare `overlayError`. Every
`setOverlay` call clears it.

*Alternative:* keep the invalid value in `overlay` as a string and check it
during render. That was rejected because every consumer would need to guard
against a non-layer value.

### Shaded layer is derived, with a per-selection override

A pure function in `view.ts` decides the shaded layer:

```
shadedLayer(state, dismissedFor) =
  overlay === null                          -> base
  shadeOn === "overlay"                     -> overlay
  selected is a district (isOffice) and
    dismissedFor !== selected               -> overlay
  otherwise                                 -> base
```

`dismissedFor` is non-URL state in `ViewStore`. When the user sets Shade to
the base layer while the automatic switch is active, the store records the
current `selected` id there. This keeps their choice until the selection
changes, whether by a click, search, Back, or a new URL, which satisfies the "Shade changed during the switch"
scenario. The store exposes `shadedLayer` and `outlinedLayer` (the other one,
or null) as getters.

*Alternative:* write the automatic switch into `shadeOn` on selection. That
was rejected because clearing the selection could not tell an automatic
overlay setting from the user's own, and the URL would record a setting the
user never chose.

### Shading choices follow the shaded layer

`normalize` keeps the stored `shading` when either shown layer (base or
overlay) offers it, so a choice made while the overlay is shaded is not lost.
A separate `effectiveShading` falls back to map
colors when the derived shaded layer doesn't offer the stored shading. For
example, party shading moves to towns during the automatic switch. The map,
legend, and Shading select all use the effective value. The stored value is
left alone, so party shading comes back when the switch ends.

### Map rendering

In `MapView.svelte`, the `base` pane and renderer are renamed `shaded`, and
the built layer is keyed on `app.view.shadedLayer` instead of
`app.view.base`. The existing check that rebuilds when `built.layer` changes
already handles the swap. The overlay effect becomes one outline layer for
`outlinedLayer`, which may be the base layer, styled with `OVERLAY_STYLES`.
Precinct rows are loaded when the shaded layer is `precinct`, not when the
base layer is. Labels, tooltips, and hover follow the shaded layer without
further change.

### Controls

- **Overlay:** a `<select>` with "None" (value `""`) and every layer except
  the base layer. It replaces the `<details>` menu, so the popup positioning,
  Escape, and close-on-outside-click code are deleted.
- **Shade:** a `<select>` with two options, labeled with the layer names, such
  as "State Senate (base)" and "Cities and towns (overlay)". Its value is
  `shadedLayer`. It is disabled when there is no overlay.
- **Shading:** lists `shadingsFor(shadedLayer)` and shows `effectiveShading`.
- **Invalid overlay:** a `role="alert"` message in the control bar, such as
  `Overlay "moon" was not recognized.` It shows while `overlayError` is set.
  The control bar was chosen over the panel because the panel's content
  depends on the selection, and this error is about the layers.

## Risks / Trade-offs

- [Selecting a district with the precinct overlay loads precinct rows, a large
  file] → This is the same load as making precincts the base layer, and the
  existing loading indicator covers it.
- [After the automatic switch, clicking a shaded precinct or town selects it.
  That feature is not a district, so the shading returns to the base layer,
  and the map changes under the user's click] → This follows the rule the
  user chose. If it feels jarring in use, a follow-up can keep the overlay
  shaded while the selection belongs to the overlay layer.
- [Removing the overlays menu removes its narrow-screen positioning code] →
  Native selects need no positioning. Check the 375 px layout still wraps
  cleanly with three selects.

## Migration Plan

No data migration. Old `overlays=` links stop drawing overlays. This is
acceptable because the site has no users yet. Deploy as usual. To roll back,
revert the commit.
