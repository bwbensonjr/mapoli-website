<script lang="ts">
  // The cities and towns that overlap a district, with both population shares,
  // whether the whole town is included, and the town's precincts in the district.
  import { getApp } from "../app.svelte";
  import FeatureButton from "../components/FeatureButton.svelte";
  import LoadError from "../components/LoadError.svelte";
  import type { District } from "../data/types";
  import { formatPopShare } from "../format";
  import { OFFICE_COLUMNS } from "../layers";

  let { district }: { district: District } = $props();
  const app = getApp();
  const towns = $derived(app.atlas.overlaps(district.id, "city-town"));
  const rows = $derived(app.precinctRows);
  $effect(() => rows.ensure());
  const column = $derived(OFFICE_COLUMNS[district.office]);
</script>

<p class="note">
  Population shares come from census estimates for each precinct. A town is whole when all of its precincts
  are in the district.
</p>
<ul class="places">
  {#each towns as town (town.other)}
    {const name = $derived(app.atlas.name(town.other))}
    <li>
      <h3>
        <FeatureButton id={town.other}>{name}</FeatureButton>
        <span class="tag">{town.otherWithinSelf ? `All of ${name}` : `Part of ${name}`}</span>
      </h3>
      <dl class="facts">
        <dt>Share of the district's population</dt>
        <dd>{formatPopShare(town.shareOfSelf)}</dd>
        <dt>Share of {name}'s population in the district</dt>
        <dd>{formatPopShare(town.shareOfOther)}</dd>
      </dl>
      {#if rows.value}
        {const precincts = $derived(
          (rows.value?.in(town.other) ?? []).filter((p) => p.districts[column] === district.id),
        )}
        <p class="muted">Precincts in the district ({precincts.length}):</p>
        <ul class="precinct-list">
          {#each precincts as p (p.id)}
            <li><FeatureButton id={p.id}>{p.short_name}</FeatureButton></li>
          {/each}
        </ul>
      {/if}
    </li>
  {/each}
</ul>
{#if rows.status === "error" && rows.error}
  <LoadError error={rows.error} onretry={() => rows.ensure()} />
{:else if rows.status === "loading"}
  <p role="status">Loading the precinct lists...</p>
{/if}

<style>
  .places {
    list-style: none;
    padding: 0;
    margin: 0;
  }

  .places > li {
    border-bottom: 1px solid var(--border);
    padding: 0.6rem 0;
  }

  .places h3 {
    font-size: 1rem;
  }
</style>
