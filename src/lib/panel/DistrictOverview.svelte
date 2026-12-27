<script lang="ts">
  import { getApp } from "../app.svelte";
  import type { District } from "../data/types";
  import { formatArea, formatCount, formatDate, formatPviValue } from "../format";
  import { OFFICE_NAMES } from "../layers";

  let { district }: { district: District } = $props();
  const app = getApp();
  const incumbent = $derived(district.incumbent);
  const redistricted = $derived(app.atlas.manifest.redistricting_year);
</script>

<dl class="facts">
  <dt>Name</dt>
  <dd>{district.name}</dd>
  <dt>Office</dt>
  <dd>{OFFICE_NAMES[district.office]}</dd>
  <dt>Incumbent</dt>
  <dd>
    {incumbent.name}
    <span class="party-{incumbent.party_code}">({incumbent.party})</span>{#if incumbent.city_town},
      {incumbent.city_town}{/if}
  </dd>
  <dt>Last elected</dt>
  <dd>{formatDate(incumbent.elected)}{incumbent.special ? ", in a special election" : ""}</dd>
  <dt>PVI</dt>
  <dd><strong>{district.pvi.label}</strong> <span class="muted">({formatPviValue(district.pvi)})</span></dd>
  <dt>Population</dt>
  <dd>{formatCount(district.demographics.population)}</dd>
  <dt>Area</dt>
  <dd>{formatArea(district.demographics.area_sq_mi)}</dd>
  <dt>Cities and towns</dt>
  <dd>{district.counts.municipalities}</dd>
  <dt>Precincts</dt>
  <dd>{district.counts.precincts}</dd>
</dl>

<section class="section" aria-labelledby="district-summary">
  <h3 id="district-summary">Summary</h3>
  <p>{district.summary.text}</p>
  <p class="note">Summary in effect since {formatDate(district.summary.effective_date)}.</p>
</section>

<section class="section" aria-labelledby="district-pvi-history">
  <h3 id="district-pvi-history">PVI history</h3>
  <table class="simple-table">
    <caption>
      ma-election-db's PVI series for {district.name}. Years before {redistricted + 1} describe the
      district of the same name under its pre-{redistricted} boundaries.
    </caption>
    <thead>
      <tr>
        <th scope="col">Year</th>
        <th scope="col">PVI</th>
        <th scope="col" class="numeric">Value</th>
        <th scope="col">Boundaries</th>
      </tr>
    </thead>
    <tbody>
      {#each district.pvi_history as year (year.year)}
        <tr>
          <td>{year.year}</td>
          <td>{year.label}</td>
          <td class="numeric">{formatPviValue(year)}</td>
          <td>{year.current_boundaries ? "Current" : `Pre-${redistricted}`}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</section>
