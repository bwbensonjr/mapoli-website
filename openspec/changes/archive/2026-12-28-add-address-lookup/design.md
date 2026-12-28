# Design

## Context

See proposal.md for motivation. The atlas is a static Svelte and Leaflet app
on GitHub Pages, so any geocoding has to happen in the browser against a
public service. Facts that shape the approach:

- `boundaries.topojson` (loaded at startup) holds the town and four district
  layers; `precincts.topojson` and `precincts.json` load on demand through
  `Resource`s in `app.svelte.ts`. Every non-precinct layer is a dissolve of
  the precinct pieces, sharing one quantized arc set, so a point falls in the
  same district whether it is tested against the district shape or its
  precinct's assignment.
- `src/lib/data/geo.ts` already has `pointInGeometry` and `GeometryIndex`.
- Simplification keeps 85% of vertices (weighted), with 5 m snapping and gap
  filling up to 70 m; shapes can move by tens of meters near borders.
- Search (`search.ts`, `components/Search.svelte`) is a synchronous,
  in-memory combobox. View state (`state/view.ts`) is a URL fragment of the
  form `#/<layer>/<slug>?key=value...`, with `select` pushing history entries
  and everything else replacing.
- MassGIS publishes ArcGIS GeocodeServers at
  `https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/`.
  Checked on 2026-12-28: `MASSGIS_COMPOSITE_PRO/GeocodeServer` supports
  `suggest` and `findAddressCandidates`, returns WGS 84 with `outSR=4326`,
  and answers with `Access-Control-Allow-Origin` echoing both
  `https://bwbensonjr.github.io` and `http://localhost:5173`. Its
  suggestions include one entry per unit (`1 ASHBURTON PL, #12, ...`).

## Goals / Non-Goals

**Goals:**
- Address to districts in one search interaction, with no server of our own.
- Results that always agree with what the map draws.
- Honest about precision near boundaries; minimal data sent off-site.

**Non-Goals:**
- Reverse geocoding a clicked map point, or a "use my location" button.
- Geocoding addresses outside Massachusetts or place names (landmarks,
  businesses).
- Showing the official (unsimplified) boundaries or replacing the state's
  voter lookup.
- Caching geocoder responses beyond the in-memory request de-duplication of
  one page session.

## Decisions

### 1. MassGIS `MASSGIS_COMPOSITE_PRO` as the only geocoder
It is built on the state's address points with a streets fallback, supports
type-ahead `suggest`, and allows CORS from our origins. Alternatives:
Nominatim (usage policy forbids type-ahead, weaker house-number coverage),
the U.S. Census geocoder (no CORS, would need a proxy), commercial
geocoders (need keys a static site cannot hide). The service URL lives in one
constant in `src/lib/geocode.ts` so a move to `ONLYPOINTS_SUGGEST_PRO` or
another MassGIS locator is a one-line change. No fallback geocoder: a second
service doubles the privacy surface for a rare outage, and the failure is
reported (see the spec's failure requirement).

Compared on 2026-12-28 with ten sample queries against
`ONLYPOINTS_SUGGEST_PRO`: the points-only locator returned the same address
points but nothing for some real addresses ("500 dorchester ave") and only
one of the Williamsburg Main Streets. The composite locator also suggests
interpolated street addresses (`Addr_type` `StreetAddress`), some of them
on the wrong street ("35 Route 6A, Arlington"), and street-only entries with
no house number. So the client keeps the composite locator, drops
suggestions that do not start with a house number, and, when locating,
asks for `outFields=Addr_type` with `maxLocations=5` and takes the
best-scoring `PointAddress` candidate before any `StreetAddress`. Suggested
town names are postal names ("Dorchester", "South Boston"); the panel's
city or town comes from the map shapes, not the geocoder.

### 2. One search box, address suggestions as a separate async group
An address looks like `^\d+[A-Za-z]?(-\d+)?\s` followed by a word with at
least three letters, and the first token is not an ordinal (`\d+(st|nd|rd|th)`).
Only then does `Search.svelte` call `suggest` (debounced 300 ms, `maxSuggestions`
10 before de-duplication, `location`-free, with `countryCode=USA`), abort the
previous request with an `AbortController`, and time out after 8 s. Local
name results render immediately; the "Addresses" group appends when the
response arrives, and the option list (`aria-activedescendant` ids, the
live-region count) is rebuilt from the combined list. A second box was
considered: clearer, but it costs header space on phones and makes visitors
choose a box before typing.

`SearchResult` gains a variant for addresses (label, `magicKey`) rather than
forcing addresses into `SearchEntry`, which is keyed by feature id.

### 3. Suggestion cleanup in the client
Strip a `#unit` or `(#... )` segment after the street, title-case words
except state code, format as `Street, Town, MA ZIP`, then de-duplicate by the
cleaned text. Choosing a suggestion calls `findAddressCandidates` with its
`magicKey`, `SingleLine` set to the cleaned text, `outSR=4326`,
`maxLocations=1`. Enter on an unmatched address-like query calls
`findAddressCandidates` with the raw text and takes the top candidate if
its score is at least 80; otherwise "no matching address".

### 4. Locate by point-in-polygon on the published shapes
A new `locate(point)` in `src/lib/data/locate.ts` runs `pointInGeometry`
over `city-town` and the four office layers from `GeometryIndex` (instant,
already loaded), with a bounding-box prefilter per feature cached on first
use. The precinct is found the same way once `precinctShapes` resolves; its
row from `precinctRows` gives the ward and precinct name. Using the precinct
row's district assignments for everything was considered (it is the source
of truth in the pipeline), but it makes the whole answer wait for ~3.4 MB of
precinct data; since the layers share arcs the two answers coincide, and the
spec's "panel matches the map" scenario guards it with a test on fixture
data.

### 5. Boundary proximity on the displayed shapes
For each containing feature, compute the minimum distance from the point to
its rings' segments in meters, using an equirectangular projection at the
point's latitude (error well under 1% at this scale). Under 75 m, flag that
layer. 75 m covers the 70 m gap fill plus snapping. The note links to the
Secretary of the Commonwealth's voter lookup (`https://www.sec.state.ma.us/WhereDoIVoteMA/WhereDoIVote`,
to be confirmed during implementation).

### 6. The pin is view state: `at=<lat>,<lng>`
`ViewState` gains `at: [number, number] | null`, parsed and written with five
decimals (about 1 m), validated against a loose Massachusetts bounding box
(lat 41-43.5, lng -73.6 to -69.8) in `parseFragment`; the exact
"inside a town" check happens after load. A new `ViewStore.locate(point)`
sets `at`, clears `selected`, and pushes; `clearPin()` pushes with
`at: null`; `reset()` already pushes `DEFAULT_VIEW`, which gets `at: null`.
`select()` keeps `at`, so the pin survives browsing its districts, and
Escape (which calls `select(null)`) falls back to the address panel. The
user chose to keep coordinates in the URL for sharing; the street address is
not, so the panel heading after a reload is "Pinned location in <town>".

The street address text is held in `AppState` as `$state` keyed by the
point it was located at; if the URL's `at` no longer matches (Back, a shared
link), the generic heading is used.

### 7. Map and panel
`MapView.svelte` draws a Leaflet marker with a `divIcon` (styled in CSS, no
image assets, `keyboard: false`, `title` and `alt` set to the address or
"Pinned location") in a pane above the outline and selection panes, and
fits to the point at zoom 16 when `at` changes by a locate or on first load
with no selection. `Panel.svelte` shows a new `LocationDetails.svelte` when
`at` is set and nothing is selected, and a "Back to address" link above the
details header when both are set. Rows reuse `FeatureButton` and the table
hover highlighting.

## Risks / Trade-offs

- [MassGIS changes the service name, CORS, or goes away] → One constant;
  failure state keeps name search usable; a live test (skipped in CI, like
  `pipeline/tests/test_live_*.py`) checks suggest and CORS headers on demand.
- [Rate limits or load on a state service] → Debounce, abort, address-only
  trigger, and in-session de-duplication keep requests to a few per lookup.
- [Simplified shapes misplace a house near a line] → Boundary note with a
  link to the official lookup; the 75 m threshold is a constant to tune.
- [Coordinates in a shared URL identify a home] → Only sent when the user
  shares; the URL has no address text; the Sources view says what is sent
  to MassGIS. Rounding coarser than 1 m was rejected because it can move a
  point across a line.
- [Async results inside a synchronous combobox] → Active index is reset when
  the address group arrives only if the highlight was in that group; tests
  cover arrow-key navigation across the arrival.
- [Precinct data is large on phones] → Already loaded on demand for precinct
  selection; the town and districts show first, the precinct row fills in.

## Migration Plan

Additive. Old URLs have no `at` and behave as before. Rollback is a revert;
URLs with `at` then ignore it as an unknown parameter.

## Open Questions

- The exact official lookup URL to link from the boundary note.
- Whether `ONLYPOINTS_SUGGEST_PRO` gives cleaner suggestions than
  `MASSGIS_COMPOSITE_PRO`; decide by comparing a dozen sample addresses
  during implementation (no spec change either way).
