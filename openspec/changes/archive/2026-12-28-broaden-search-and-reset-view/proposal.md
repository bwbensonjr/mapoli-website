# Proposal

## Why

Search returns only one kind of answer for each name, so it hides useful
choices. Typing "Eldridge" finds Jamie Eldridge's State Senate district but
not the 37th Middlesex, which he represented in the House, and typing
"Watertown" finds the town but not the districts that cover it. There is also
no quick way back to the starting view: once a visitor has zoomed in, changed
layers, or selected a feature, they have to undo each step or edit the URL.

## What Changes

- Search also matches former members of each current district, found in that
  district's election history. A result for a former member names the office,
  the district, the years they won it, and whether those wins were under
  earlier boundaries. Choosing it selects the current district.
- When the query names a city or town in full, search also lists every
  current district that contains all or part of it, after the town itself,
  each labeled with its office, incumbent, and whether it contains all or
  part of the town.
- The page title in the header becomes a link that restores the default view
  (no selection, State Representative base layer, no overlay, map colors,
  default labels, opacity, and tab) and fits the map to the whole state.
- The map gains a "reset view" button, next to the zoom buttons, that fits
  the map to the whole state without changing the selection, layers, or URL.
- The pipeline publishes each district's former members (name, party, and
  first and last election won) in `districts.json`, so search can match them
  at startup without loading the election files.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `atlas-navigation`: search matches former members and lists the districts
  that contain a fully named town; the page title restores the default view.
- `map-explorer`: a reset view control fits the map to the whole state.
- `site-data-pipeline`: each district lists its former members.

## Impact

- Pipeline: `pipeline/src/mapoli_data/politics.py` and `build.py` derive
  former members from the election records; `contract/atlas-data.schema.json`
  gains the field (an addition, so the schema version stays the same); generated types in
  `src/lib/data/types.ts` follow.
- Site: `src/lib/search.ts` (index and ranking), `Search.svelte` (longer,
  scrolling result lists), `Atlas.svelte` (title link), `app.svelte.ts` and
  `state/store.svelte.ts` (reset to defaults, request to fit the state),
  `map/MapView.svelte` (reset view control and fitting on request).
- Data size: `districts.json` grows by a few names per district; no new
  startup file.
