# Design

## Context

- View state lives in `ViewState` (`src/lib/state/view.ts`): it is normalized,
  parsed from and written to the URL fragment, and changed only through
  `ViewStore` setters (`src/lib/state/store.svelte.ts`). The setters push or
  replace a history entry. The `shadedLayer(state, dismissedFor)` and
  `outlinedLayer` helpers already work out which layer is filled and which
  is outlined, including the switch to the overlay while a district is
  selected.
- `MapView.svelte` builds label items only from `built.features`, which holds
  the shaded layer's geometry. Label placement (`placeLabels`, `boxProbes`,
  the point-in-polygon check) does not depend on which layer the features
  come from. Precinct labels need `app.precinctRows` for short names.
- Fill opacity comes from `fillOpacity(shading, selected)` in
  `src/lib/shading.ts`: 0.45 for PVI and party, 0.5 for map colors, and
  0.15 for the selected feature. `Legend.svelte` reads the same function.
- Vote shares go through `formatShare(value, digits = 1)` in
  `src/lib/format.ts`. Demographic shares (`Measures`, the office table's
  demographic view) and the presidential Democratic share use the same
  function, so a format change has to be applied per call site.

## Goals / Non-Goals

**Goals:**
- Add both new settings as view-state fields, so they behave like Shade:
  normalized, in the URL, with no history entries of their own.
- Keep today's look when neither setting is touched.

**Non-Goals:**
- Labeling both layers at once, or turning labels off.
- Separate opacity values per shading, or opacity for outlines or labels.
- Changing population, demographic, or presidential share formats.

## Decisions

### Labels setting has three values, with "shaded" as the default

`labelsOn: "shaded" | "base" | "overlay"`, default `"shaded"`. A new helper,
`labeledLayer(state, dismissedFor)`, returns `shadedLayer(...)` for
`"shaded"`, `state.base` for `"base"`, and `state.overlay` for `"overlay"`.
`normalize` sets `labelsOn` back to `"shaded"` when there is no overlay.

Alternative considered: a two-value base/overlay setting that copies Shade
exactly. That would break today's behavior, where selecting a district moves
the labels to the overlay with the shading (for example, precinct names
after zooming to a Senate district). Keeping "Shaded layer" as the default
preserves that behavior. The explicit choices are for users who want a fixed
label layer.

The select reads "Shaded layer", "<Base name> (base)", and
"<Overlay name> (overlay)", matching the Shade control's wording.

### Labels are built from whichever layer is labeled

The label effect in `MapView` reads `app.view.labeledLayer` and that layer's
features from `app.geometry.layer(...)`, instead of `built.features`. It
depends on the labeled layer's geometry and, for precincts, on
`precinctRows`. The labeled layer is always one of the layers already shown,
so no extra geometry is downloaded and precincts stay load-on-demand. Labels
stay in the non-interactive `labels` pane, so labeling the outlined layer
does not affect hover or clicks.

### Opacity is a nullable view field; null means the per-shading defaults

`opacity: number | null`, as a whole percent from 10 to 90 in steps of 5.
`null` keeps `FILL_OPACITY[shading]`. `fillOpacity(shading, selected,
opacity)` gains the setting:

- normal fill: `opacity / 100` if set, else `FILL_OPACITY[shading]`
- selected fill: `SELECTED_FILL_OPACITY` when unset (unchanged look), else
  `normal / 3`, which matches today's ratio of 0.15 to 0.45 and stays lighter
  than the neighbors at every setting

The slider shows the effective opacity (45 or 50 when unset). The first time
it is moved it writes a concrete value. The URL parameter is `opacity=<n>`:
a value outside the range or not a number is ignored, and a value between
steps snaps to the nearest step.

Alternative considered: a single global default of 45% that replaces the
per-shading values. That would change map colors from 50% for users who
never touch the slider, which goes against the goal of keeping today's look
unchanged.

The slider is an `<input type="range">` labeled "Fill opacity", with
`aria-valuetext` such as "45%". The view updates on `input`, so the map
follows the drag. Each update replaces the current history entry, so it adds
none.

### Whole vote shares get their own formatter

Add `formatVoteShare(value)` to `format.ts`. It returns `MISSING` for no
value, "<1%" for values in (0, 0.005), ">99%" for values in [0.995, 1), and
`${Math.round(value * 100)}%` otherwise. Use it in `CandidateCell`,
`ElectionSummary`, `DistrictElections`, and the winner-share column of
`OfficeTable`. Leave `formatShare` and its other callers unchanged. Sort
keys keep using the raw value.

Alternative considered: changing `formatShare`'s default to 0 digits. That
would also change demographic and presidential shares, which this change
leaves alone.

## Risks / Trade-offs

- [High opacity hides the basemap] → The slider stops at 90%, the default is
  unchanged, and the spec limits the readability guarantee to the default.
- [Labels on the outlined layer can sit over a differently shaded feature and
  be read as naming it] → Labels keep their current halo style. The outlined
  layer's borders are drawn, so the label's feature is visible.
- [Rounding makes close races look tied ("50%" and "50%")] → Accepted: the
  request is for whole percentages. Sorting still uses exact values.
- [Recomputing labels for precincts as an outlined layer] → Same cost as
  today when precincts are shaded. Placement already skips items off screen.

## Migration Plan

Front-end only. Old URLs have neither new parameter and open as before.
Rollback is a revert.
