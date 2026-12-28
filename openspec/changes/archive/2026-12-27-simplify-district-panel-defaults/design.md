# Design

## Context

See proposal.md for the motivation. Current state:

- `src/lib/state/view.ts` holds `DEFAULT_VIEW` (State Representative base,
  city and town overlay, PVI shading, Overview tab). Values equal to the
  defaults are left out of the URL fragment, and `normalize` falls back to
  PVI when a shading is not offered for the base layer.
- `DistrictDetails.svelte` renders five tabs: Overview (facts, PVI with its
  decimal value, Summary, PVI history table), Elections (`DistrictElections`),
  Demographics, Places (`DistrictPlaces`, one block of prose and facts per
  town), and Overlaps.
- `formatPviValue` writes the signed decimal shown after the label on the
  district, municipality, and precinct panels and in the PVI history table.

## Goals / Non-Goals

**Goals:**

- Fewer words in the district panel with no loss of information a reader
  uses.
- Keep old shared URLs working: they must still open something sensible.

**Non-Goals:**

- Changing the data, the pipeline, or the PVI values themselves.
- Changing the municipality or precinct tab layouts beyond dropping the PVI
  decimal.
- Redirecting old `tab=` values to a specific tab.

## Decisions

- **Reuse `DistrictElections` inside the Overview.** It already loads the
  office's election file on first render, handles errors with a retry, and
  lays itself out as cards in a narrow panel. Wrapping it in an "Elections"
  section after Summary moves it without duplicating code. The cost is that
  opening any district now fetches the office's election history file; that
  file is small and cached, and the Elections tab was the most used tab.
- **PVI history as its own component and tab (`pvi`).** The table moves out
  of `DistrictOverview` unchanged except for the dropped decimal "Value"
  column. It sits right after Overview because it is the other political
  summary of the district.
- **Municipalities as a `simple-table`.** One row per town: the town as a
  row header button, "Of district" and "Of town" as right-aligned numeric
  columns, and the precincts as the existing wrapping link list. "All" in
  the "Of town" column replaces the "All of / Part of" tag. A single caption
  replaces the per-town prose. Alternative considered: the sortable `Table`
  component; rejected because a district rarely has more than a dozen towns
  and the precinct cell holds links, which that component does not render.
- **Tab ids.** The renamed tab uses `municipalities` and the new one `pvi`.
  Unknown tab ids already fall back to Overview, so old `tab=elections`
  links land where the elections now are and `tab=places` lands on
  Overview. No alias table is kept.
- **Defaults and fallback.** `DEFAULT_VIEW` becomes no overlays and map
  colors, and `normalize` falls back to `DEFAULT_VIEW.shading` so the
  fallback always matches the default. Since defaults are omitted from the
  fragment, a URL with an overlay now writes `overlays=city-town` and a URL
  with PVI writes `shade=pvi`.
- **Remove `formatPviValue`.** Nothing uses it once the decimal is gone; the
  `Pvi.value` field stays in the data for shading.

## Risks / Trade-offs

- [Old URLs that relied on implicit defaults change appearance] → Only the
  shading and town overlay differ, and both are one click away; selection,
  base layer, and tab are unaffected.
- [Overview now waits on the election file] → The facts and summary render
  immediately; only the Elections section shows its loading or error state.
- [Precinct lists in a narrow table cell] → The list wraps inside the cell;
  checked at panel width with Boston's 23 precincts in 10th Suffolk.

## Migration Plan

Ship as a normal site deploy. Rollback is a revert of the code change; no
data or URL migration is needed.
