# Proposal

## Why

The README's first question is "Who are the legislators representing a
particular municipality or address?", and the atlas answers it only for a
municipality. A visitor who knows their home address but not their districts
has to find their street on the map and click each layer in turn, and a
house near a district line is easy to place on the wrong side. MassGIS runs a
public statewide geocoder, built on the state's address points, that answers
browser requests from this site's origin, so the static site can find an
address without a server of its own.

## What Changes

- The search box also finds Massachusetts street addresses. When the query
  starts with a house number, address suggestions from the MassGIS geocoder
  appear in their own group after the town, district, and legislator results.
- Choosing an address locates it: the map drops a pin there and zooms to it,
  and the panel lists the city or town, ward and precinct, and the State
  Representative, State Senate, Governor's Council, and U.S. House districts
  that contain it, each with its incumbent. Each row selects that feature.
- An address close to a district or town line is marked as near a boundary,
  with a pointer to the Secretary of the Commonwealth's official lookup,
  because the map's shapes are simplified.
- The pin is kept in the URL as rounded coordinates (`at=<lat>,<lng>`), never
  as the street address, so a shared or reloaded link shows the same pin and
  districts. The street address text is shown only in the session that looked
  it up.
- Locating an address adds a history entry; the pin stays while the visitor
  selects its districts, and is removed by its clear button, by locating
  another address, or by the page title's reset.
- Errors are reported plainly: no matching address, an address outside
  Massachusetts, or a geocoder that cannot be reached. Name search keeps
  working when the geocoder is down.
- The Sources view credits the MassGIS geocoding service.

## Capabilities

### New Capabilities

- `address-lookup`: finding a Massachusetts street address, placing it on
  the map, and listing the town, precinct, and districts that contain it.

### Modified Capabilities

- `atlas-navigation`: search also offers addresses; the URL records the
  located point; the page title's reset clears it.
- `map-explorer`: the Sources view credits the geocoder.

## Impact

- Site only. New modules for the geocoder client (`src/lib/geocode.ts`) and
  for locating a point in the loaded layers; changes to
  `components/Search.svelte` (address group, debounced requests),
  `state/view.ts` and `state/store.svelte.ts` (the `at` parameter),
  `app.svelte.ts`, `map/MapView.svelte` (pin), `panel/Panel.svelte` (new
  location panel), and `components/Sources.svelte`.
- New runtime dependency on an external service:
  `arcgisserver.digital.mass.gov` (MassGIS `MASSGIS_COMPOSITE_PRO`
  GeocodeServer). Address text typed into search is sent to MassGIS once it
  looks like an address; nothing is sent for name searches.
- Locating an address loads the precinct shapes and precinct data on demand,
  as selecting a precinct already does.
- No pipeline, contract, or data file changes.
