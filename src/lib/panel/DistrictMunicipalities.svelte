<script lang="ts">
  // The cities and towns that overlap a district: each one's share of the
  // district, the share of the town in the district, and its precincts there.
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

<table class="simple-table municipalities">
  <caption>Shares of population, from census estimates by precinct.</caption>
  <thead>
    <tr>
      <th scope="col">Municipality</th>
      <th scope="col" class="numeric">Of district</th>
      <th scope="col" class="numeric">Of town</th>
      <th scope="col">Precincts</th>
    </tr>
  </thead>
  <tbody>
    {#each towns as town (town.other)}
      <tr>
        <th scope="row"><FeatureButton id={town.other}>{app.atlas.name(town.other)}</FeatureButton></th>
        <td class="numeric">{formatPopShare(town.shareOfSelf)}</td>
        <td class="numeric">{town.otherWithinSelf ? "All" : formatPopShare(town.shareOfOther)}</td>
        <td>
          {#if rows.value}
            {const precincts = $derived(
              (rows.value?.in(town.other) ?? []).filter((p) => p.districts[column] === district.id),
            )}
            <ul class="precinct-list">
              {#each precincts as p (p.id)}
                <li><FeatureButton id={p.id}>{p.short_name}</FeatureButton></li>
              {/each}
            </ul>
          {/if}
        </td>
      </tr>
    {/each}
  </tbody>
</table>
{#if rows.status === "error" && rows.error}
  <LoadError error={rows.error} onretry={() => rows.ensure()} />
{:else if rows.status === "loading"}
  <p role="status">Loading the precinct lists...</p>
{/if}

<style>
  .municipalities tbody th {
    font-weight: normal;
    background: none;
    white-space: nowrap;
  }

  .municipalities .precinct-list {
    margin: 0;
    font-size: inherit;
  }
</style>
