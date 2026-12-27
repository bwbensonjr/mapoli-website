<script lang="ts">
  // One precinct piece: where it is, its districts and incumbents, and its
  // presidential results.
  import { getApp } from "../app.svelte";
  import FeatureButton from "../components/FeatureButton.svelte";
  import PresidentialTable from "../components/PresidentialTable.svelte";
  import type { Precinct } from "../data/types";
  import { formatCount, formatPviValue } from "../format";
  import { OFFICE_COLUMNS, OFFICE_IDS, OFFICE_NAMES } from "../layers";

  let { precinct }: { precinct: Precinct } = $props();
  const app = getApp();
</script>

<dl class="facts">
  <dt>City or town</dt>
  <dd><FeatureButton id={precinct.municipality}>{precinct.city_town}</FeatureButton></dd>
  {#if precinct.ward}
    <dt>Ward</dt>
    <dd>{precinct.ward}</dd>
  {/if}
  <dt>Precinct</dt>
  <dd>{precinct.precinct}</dd>
  <dt>Population</dt>
  <dd>{formatCount(precinct.demographics.population)}</dd>
  <dt>PVI ({app.atlas.pviYear})</dt>
  <dd>
    {#if precinct.pvi}
      <strong>{precinct.pvi.label}</strong> <span class="muted">({formatPviValue(precinct.pvi)})</span>
    {:else}
      Unavailable
    {/if}
  </dd>
</dl>

<section class="section">
  <h3>Districts</h3>
  <dl class="facts">
    {#each OFFICE_IDS as office (office)}
      {const id = $derived(precinct.districts[OFFICE_COLUMNS[office]])}
      {const d = $derived(app.atlas.district(id))}
      <dt>{OFFICE_NAMES[office]}</dt>
      <dd>
        <FeatureButton {id}>{app.atlas.name(id)}</FeatureButton>{#if d},
          {d.incumbent.name} <span class="party-{d.incumbent.party_code}">({d.incumbent.party_code})</span>{/if}
      </dd>
    {/each}
  </dl>
</section>

<section class="section">
  <h3>President</h3>
  {#if precinct.presidential.length}
    <PresidentialTable
      years={precinct.presidential}
      caption="Presidential votes in this precinct, mapped to the current precinct boundaries."
    />
  {:else}
    <p>No presidential votes are recorded for this precinct.</p>
  {/if}
</section>
