<script lang="ts">
  import { getApp } from "../app.svelte";
  import type { District } from "../data/types";

  let { district }: { district: District } = $props();
  const app = getApp();
  const redistricted = $derived(app.atlas.manifest.redistricting_year);
  // Newest first, like the other tables; the data is oldest first.
  const years = $derived([...district.pvi_history].sort((a, b) => b.year - a.year));
</script>

<table class="simple-table">
  <caption class="visually-hidden">Partisan Voting Index by year</caption>
  <thead>
    <tr>
      <th scope="col">Year</th>
      <th scope="col">PVI</th>
      <th scope="col">Boundaries</th>
    </tr>
  </thead>
  <tbody>
    {#each years as year (year.year)}
      <tr>
        <td>{year.year}</td>
        <td>{year.label}</td>
        <td>{year.current_boundaries ? "Current" : `Pre-${redistricted}`}</td>
      </tr>
    {/each}
  </tbody>
</table>
