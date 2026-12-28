<script lang="ts">
  // Data sources, their freshness, and the known limits of the data.
  import type { Manifest } from "../data/types";
  import { formatDate } from "../format";
  import { GEOCODER_URL } from "../geocode";

  let { manifest }: { manifest: Manifest } = $props();
</script>

<h2 id="sources-title">About the data</h2>
<dl class="facts">
  <dt>Latest election in the data</dt>
  <dd>{formatDate(manifest.latest_election_date)}</dd>
  <dt>Data built</dt>
  <dd>{formatDate(manifest.built_at)}</dd>
</dl>

<h3>Sources</h3>
<ul class="sources">
  <li>
    Election results, incumbents, district PVI, and district summaries:
    <a href="https://github.com/bwbensonjr/ma-election-db">ma-election-db</a>, which compiles results
    from the Massachusetts Secretary of the Commonwealth's election statistics.
  </li>
  <li>
    Population and demographics: the U.S. Census Bureau's American Community Survey, 5-year estimates
    for {manifest.census_year}, as prepared in ma-election-db.
  </li>
  <li>
    Precinct, town, and district boundaries: MassGIS, for the {manifest.redistricting_year} redistricting,
    via ma-election-db.
  </li>
  <li>
    Address search: the <a href={GEOCODER_URL}>MassGIS
    geocoding service</a>, built on the state's address points. Text typed into search that looks like a
    street address is sent to it; names are not. The street address is not saved, but the pinned point
    is kept in the page's link.
  </li>
  <li>
    Basemap: <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> standard tiles, from
    OpenStreetMap contributors.
  </li>
</ul>

<h3>Notes</h3>
<ul class="sources">
  <li>
    A district's incumbent is the winner of its most recent election. Vacancies and resignations since
    then are not in the data, so each district shows the date its incumbent was last elected.
  </li>
  <li>
    District PVI values are ma-election-db's. Town and precinct PVI are computed here from presidential
    votes with the same method.
  </li>
  <li>
    Population shares between layers come from census estimates for each precinct, so they are
    approximate.
  </li>
  {#each manifest.known_gaps as gap (gap.id)}
    <li>{gap.reason}</li>
  {/each}
</ul>
<p class="note">
  This is an experimental version of <a href="https://mapoli.us">mapoli.us</a>.
</p>

<style>
  h2 {
    font-size: 1.25rem;
    margin-bottom: 0.5rem;
  }

  h3 {
    font-size: 1rem;
    margin: 1rem 0 0.25rem;
  }

  .sources {
    margin: 0;
    padding-left: 1.1rem;
  }

  .sources li {
    margin: 0.3rem 0;
  }
</style>
