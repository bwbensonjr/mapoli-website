<script lang="ts">
  // A town's presidential results, and the latest district-wide result in each
  // of its districts.
  import { getApp } from "../app.svelte";
  import ElectionSummary from "../components/ElectionSummary.svelte";
  import FeatureButton from "../components/FeatureButton.svelte";
  import PresidentialTable from "../components/PresidentialTable.svelte";
  import type { Municipality } from "../data/types";
  import { OFFICE_IDS, OFFICE_NAMES } from "../layers";

  let { town }: { town: Municipality } = $props();
  const app = getApp();
</script>

<section class="section">
  <h3>President</h3>
  <PresidentialTable
    years={town.presidential}
    caption="Presidential votes in {town.name}. PVI pairs each election with the one before it."
  />
</section>

<section class="section">
  <h3>Legislative and congressional districts</h3>
  <p class="note">
    These are the latest district-wide results in each district that includes part of {town.name}, not
    results within {town.name}.
  </p>
  {#each OFFICE_IDS as office (office)}
    <h4>{OFFICE_NAMES[office]}</h4>
    <ul class="results">
      {#each app.atlas.overlaps(town.id, office) as o (o.other)}
        {const d = $derived(app.atlas.district(o.other))}
        {#if d}
          <li>
            <p class="district-line">
              <span><strong>{d.short_name}</strong>, district-wide result</span>
              <FeatureButton id={d.id} tab="elections">Election history</FeatureButton>
            </p>
            <ElectionSummary election={d.latest_election} />
          </li>
        {/if}
      {/each}
    </ul>
  {/each}
</section>

<style>
  h4 {
    font-size: 0.95rem;
    margin: 0.75rem 0 0.25rem;
  }

  .results {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .results li {
    border-bottom: 1px solid var(--border);
    padding: 0.4rem 0;
    font-size: 0.9rem;
  }

  .district-line {
    display: flex;
    flex-wrap: wrap;
    gap: 0 0.6rem;
    margin: 0 0 0.2rem;
  }
</style>
