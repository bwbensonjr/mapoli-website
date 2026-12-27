# Design

## Context

See proposal.md for the motivation. Current state, all in
`src/lib/map/MapView.svelte` unless noted:

- One `L.tileLayer` on Esri World Light Gray Canvas (`TILES`,
  `TILE_ATTRIBUTION`), `maxNativeZoom` 16, map `maxZoom` 16. A comment records
  why CARTO Positron was dropped: keyless tiles now carry an "API KEY
  REQUIRED" stamp.
- `styleFeature` fills every base layer feature at `fillOpacity` 0.78 (PVI,
  party) or 0.72 (map colors). No-data features use a canvas hatch pattern.
- The selection is a separate outline (`selectionLayer`, white 9 px under
  black 4 px, `fill: false`) on its own pane. The base fill of the selected
  feature is not touched, so it is as opaque as everything else.
- The legend (`src/lib/map/Legend.svelte`) paints the PVI ramp and the
  swatches at full opacity from `shading.ts` (`PVI_STOPS`,
  `swatchBackground`), on a 92% white panel.
- mapoli.us (`bwbensonjr/mapoli`, `interactive/*.html`) uses
  `https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png` with `fillOpacity: 0.4`.

## Goals / Non-Goals

**Goals:**

- Streets, place names, water, and parks readable under the shading,
  especially inside the selected feature.
- Map and legend colors that agree.
- PVI classes still distinguishable (the "Boston precincts are told apart"
  scenario must still hold).

**Non-Goals:**

- A basemap switcher or user-adjustable opacity control.
- Raising the map's `maxZoom` beyond 16 or changing zoom behavior.
- Changing the PVI, party, or map color palettes themselves.
- Vector tiles or any keyed tile service.

## Decisions

### Basemap: OpenStreetMap standard tiles

Use `https://tile.openstreetmap.org/{z}/{x}/{y}.png` (no `{s}` subdomains,
which OSM retired), `maxNativeZoom` 19, attribution
`&copy; OpenStreetMap contributors` linking to the copyright page.

- Matches mapoli.us, which is the look the user asked for.
- Keyless, no stamp, full street and place detail at every zoom we allow.
- Alternatives considered:
  - Esri World Street Map or World Topographic Map: keyless and detailed,
    but heavier and more saturated than OSM, and a different look from
    mapoli.us. Kept as the fallback (see Risks), since swapping is a URL and
    attribution change.
  - CARTO Voyager or Positron: now require a key for clean tiles.
  - Stadia/Stamen, MapTiler, Mapbox: require an account and key, which the
    static site would have to expose.

Keep the URL and attribution as named constants at the top of `MapView.svelte`
so a later swap stays a two-line change, and update the comment explaining the
choice.

### Translucent fills, shared with the legend

Add fill opacity constants to `src/lib/shading.ts`, one per shading kind
(starting at 0.45 for PVI and party, 0.5 for map colors, and a selected-fill
value starting at 0.15), and a function that returns the opacity for a
shading. `styleFeature` and the legend both read them, the same way the
map and legend already share `PVI_STOPS`, so they cannot drift apart.

- Map colors start higher because Set3 is already pale; at 0.4 several of its
  colors nearly vanish over OSM's beige land.
- PVI starts a little above mapoli.us's 0.4 because the diverging scale must
  keep D+15, D+25, and D+35 apart; the darker end of RdBu survives 0.45 well.
- The values are starting points: task 2 sets them by looking at Boston
  precincts (PVI) and statewide towns (map colors) in the browser.
- Alternative considered: blend each color toward white in `pviColor` and keep
  an opaque fill. Rejected: an opaque fill still hides the basemap, which is
  the whole point.

The no-data hatch keeps its pattern and takes the same opacity as the active
shading, so missing data stays visible but no longer blocks the map.

### Legend at the map's opacity

Apply the shared opacity to the ramp and swatch elements (CSS `opacity`), so
they render over the legend's white panel the way fills render over light
basemap areas. Text and borders stay fully opaque. This keeps
`swatchBackground` and the ramp gradient unchanged.

### Lighter fill for the selected feature

`styleFeature` gives the feature whose id equals `app.view.selected` the
selected-fill opacity. The selection effect already runs when the selection
changes; it also calls `setStyle(styleFeature)` on the base layer (or restyles
just the old and new paths) so the previous selection returns to normal.
A selection on a different layer than the base matches no base feature, so
the base shading is unchanged, as the spec requires. Hover's `resetStyle`
reapplies `styleFeature`, so the selected fill survives hover.

- Alternative considered: keep the base fill and rely on the outline alone.
  Rejected: the user's specific complaint is the geography inside the
  selection.
- Alternative considered: fill the selection with zero opacity. Rejected: a
  faint tint keeps the selected feature's shading readable against its
  neighbors and in the legend.

### Borders, overlays, and labels over a busier basemap

Keep current stroke colors and weights at first. OSM draws roads in orange and
yellow and boundaries in purple, so check that base borders (`#1f2328`),
the State Representative overlay (`#6639ba`), and labels stay distinct. Adjust
only what fails the check: darker or heavier strokes, or a stronger label
halo.

## Risks / Trade-offs

- [OSM tile usage policy: the OSMF can block apps that send heavy traffic, no
  Referer, or no attribution] → The site is low traffic, the browser sends the
  Referer (confirm no `no-referrer` policy in `index.html`), and attribution
  is shown. If usage grows or tiles get blocked, switch the two constants to
  Esri World Street Map.
- [OSM's colors (green parks, orange roads) can shift how PVI blues and reds
  read through a translucent fill] → Verified by eye on Boston and western
  Massachusetts during task 2. If hues are misleading, add a mild CSS
  desaturation filter to the tile pane only (for example `saturate(0.6)`),
  which leaves the data layers untouched.
- [Lower opacity makes PVI classes harder to tell apart] → The "Boston
  precincts are told apart" scenario is the gate; raise the PVI opacity rather
  than change the palette.
- [OSM place labels can collide with the atlas's own district labels] →
  Atlas labels draw on their own pane above the tiles with a halo; strengthen
  the halo if checks show clutter.
- [Tiles fail to load] → Unchanged behavior: data layers still draw (existing
  requirement).

## Migration Plan

Front-end only; ships with the next site build. Rollback is reverting the
commit. No data, URL, or contract changes, so shared links keep working.
