<script lang="ts">
  // A town's county, size, and PVI, and who represents it in each office.
  import { getApp } from "../app.svelte";
  import FeatureButton from "../components/FeatureButton.svelte";
  import type { Municipality } from "../data/types";
  import { formatArea, formatCount, formatPopShare, formatPviValue, MISSING } from "../format";
  import { OFFICE_IDS, OFFICE_NAMES } from "../layers";

  let { town }: { town: Municipality } = $props();
  const app = getApp();
</script>

<dl class="facts">
  <dt>County</dt>
  <dd>{town.county ?? MISSING}</dd>
  <dt>Population</dt>
  <dd>{formatCount(town.demographics.population)}</dd>
  <dt>Area</dt>
  <dd>{formatArea(town.demographics.area_sq_mi)}</dd>
  <dt>PVI ({app.atlas.pviYear})</dt>
  <dd><strong>{town.pvi.label}</strong> <span class="muted">({formatPviValue(town.pvi)})</span></dd>
</dl>

{#each OFFICE_IDS as office (office)}
  {const overlaps = $derived(app.atlas.overlaps(town.id, office))}
  <section class="section">
    <h3>{OFFICE_NAMES[office]}</h3>
    <ul class="representation">
      {#each overlaps as o (o.other)}
        {const d = $derived(app.atlas.district(o.other))}
        <li>
          <FeatureButton id={o.other}>{app.atlas.name(o.other)}</FeatureButton>:
          {#if d}{d.incumbent.name} <span class="party-{d.incumbent.party_code}">({d.incumbent.party_code})</span>{/if}
          <span class="muted">
            {o.selfWithinOther ? `whole ${town.name}` : `${formatPopShare(o.shareOfSelf)} of ${town.name}'s population`}
          </span>
        </li>
      {/each}
    </ul>
  </section>
{/each}

<style>
  .representation {
    margin: 0;
    padding-left: 1.1rem;
  }

  .representation li {
    margin: 0.15rem 0;
  }
</style>
