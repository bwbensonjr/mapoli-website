# Design

## Context

- `src/lib/search.ts` builds the index once at startup from
  `atlas.municipalities` and `atlas.districtsOf(office)`: one entry per town,
  one per district, and one per incumbent. `search()` ranks entries (exact,
  prefix, later-word prefix, all words in any order) and returns the top 10.
- Past winners exist only in `elections/<office>.json`, loaded on demand when
  a district's Elections tab opens. `state-rep.json` alone is about 1.2 MB, so
  loading every office's elections at startup just for search is too costly.
  Each record carries `date`, `winner.name`, `winner.party_code`, and
  `current_boundaries`.
- Town-to-district overlaps are already loaded at startup (`overlaps.json`)
  and indexed by `Atlas.overlaps(id, layer)`, which returns `other`,
  `selfWithinOther`, and the population shares.
- `ViewStore` (`src/lib/state/store.svelte.ts`) commits view changes with
  `push` (selection) or `replace` (everything else). `DEFAULT_VIEW` already
  defines the starting view.
- `MapView.svelte` fits the state once at startup using `stateBounds()` and
  refits only when the selection changes (`fittedTo`). Leaflet's zoom control
  sits in the top-left corner.

## Goals / Non-Goals

**Goals:**
- Former-member and containing-district results without adding a startup
  request or loading the election files.
- One code path that "fits the whole state", used by startup, the title link,
  and the reset view button.

**Non-Goals:**
- Searching losing candidates, or members of districts that no longer exist
  (those elections are already dropped by the pipeline).
- Reconciling different spellings of one person's name across records.
- Grouped or sectioned result headings in the search popup; results stay one
  flat list.

## Decisions

### Former members come from the pipeline, in `districts.json`

The pipeline already reads every election record. It will add
`former_members` to each district: `{name, party_code, first_won, last_won,
current_boundaries}`, newest `last_won` first, excluding the incumbent's
name, one entry per distinct winner name. `current_boundaries` is true if any
of that person's wins was under current boundaries. The contract schema and
generated types gain the field. The schema version stays at 1: the contract
raises it only when a field is removed or renamed, and this change only adds
one.

Alternatives: load all four election files on first keystroke (adds about
1.5 MB and a delay before results are complete); a separate `search.json`
startup file (one more request and manifest entry for a few kilobytes).
Extending `districts.json` keeps one startup file and puts the data next to
the incumbent it complements.

### Index entries gain a "former" kind and an owner town

`ResultKind` adds `"former"`. Former entries are appended after incumbent
entries, so at equal rank the `order` tie-break puts a sitting member's seat
first. Their detail reads like "Former State Representative, 37th Middlesex,
won 2002-2006, earlier boundaries".

Containing districts are not separate index entries. After ranking, for each
municipality result with rank 0 (the query equals its full name in either
form), `search()` appends that town's overlapping districts from
`atlas.overlaps(townId, office)` for each office in `OFFICE_IDS` order, with
detail "<Office>, <incumbent>, all of <Town>" or "part of <Town>" from
`selfWithinOther`. Entries already in the result list by their own match are
skipped. The index therefore needs the atlas (or a prebuilt town-to-district
map) at search time; `buildIndex` will precompute a
`Map<townId, SearchEntry[]>` so `search()` stays a pure function of the index.

The limit of 10 applies to direct matches only; containing districts are
added after the cut. Boston yields roughly 40 results, which the popup's
existing `max-height` and `overflow-y: auto` already scroll. The active
option is scrolled into view when moved with the arrow keys.

Alternative: rank containing districts alongside direct matches at a fixed
rank. Rejected because a partial query like "water" would flood the list.

### Result keys

The Svelte `#each` key is `kind:id`. A former member can match two seats in
one district only if the pipeline emitted duplicates, which it does not, but
containing districts reuse district ids, so the key becomes
`kind:id:label` and containing entries use a distinct kind
(`"contains"`) to keep keys unique.

### Resetting to defaults is a `ViewStore` method

`ViewStore.reset()` commits `DEFAULT_VIEW` with `push` when the serialized
fragment differs from the current one and does nothing to history otherwise.
`AppState.resetView()` calls it, clears `highlight`, and calls
`requestStateFit()`.

### Fitting the state is a request counter on `AppState`

`AppState` gets `stateFit = $state(0)` and `requestStateFit()` increments it.
`MapView` has an effect on `app.stateFit` that calls the existing state-fit
code (moved into a `fitState(animate)` helper). Startup calls the same
helper. `fittedTo` is left alone: clearing it would make the selection effect
refit to the selection the next time it re-runs (for example when precinct
shapes finish loading), undoing the reset.
A counter is used instead of a boolean so repeated requests at the same
state each fire.

### Title link and reset control

The `<h1>` wraps its text in `<a href="./">` (the site's base path), with a
click handler that ignores modified clicks (ctrl, meta, shift, middle) so
"open in new tab" still works, and otherwise prevents navigation and calls
`app.resetView()`. Styling keeps the heading's look.

The reset view button is a small Leaflet control (`L.Control.extend`) added
at `topleft` after the zoom control, rendered as a `<button type="button">`
with `aria-label="Show all of Massachusetts"`, a title tooltip, and a simple
text or inline-SVG glyph. It calls `app.requestStateFit()` and stops event
propagation so it does not click through to the map.

## Risks / Trade-offs

- [Name variants split one person into two entries, such as "Jamie" and
  "James B." in different years] -> Accept for now; entries are per exact
  name as published. The pipeline test covers the exact-name dedupe only.
- [Same-named districts from before earlier redistrictings may cover a
  different area] -> The "earlier boundaries" label tells the visitor the
  seat's geography has changed; choosing it shows today's district.
- [Long result lists for big cities] -> Scrolling popup and keyboard
  scroll-into-view; direct matches still come first.
- [Older data without `former_members`] -> Site and data deploy together
  from one build, so the site never reads data without the field.

## Migration Plan

Rebuild the data with the pipeline and deploy site and data together, as
for any schema change. Rollback is redeploying the previous build.
