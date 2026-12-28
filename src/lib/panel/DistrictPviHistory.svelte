<script lang="ts">
  import { getApp } from "../app.svelte";
  import type { District } from "../data/types";

  let { district }: { district: District } = $props();
  const app = getApp();
  const redistricted = $derived(app.atlas.manifest.redistricting_year);
</script>

<table class="simple-table">
  <caption>
    Years before {redistricted + 1} describe the district of the same name under its pre-{redistricted} boundaries.
  </caption>
  <thead>
    <tr>
      <th scope="col">Year</th>
      <th scope="col">PVI</th>
      <th scope="col">Boundaries</th>
    </tr>
  </thead>
  <tbody>
    {#each district.pvi_history as year (year.year)}
      <tr>
        <td>{year.year}</td>
        <td>{year.label}</td>
        <td>{year.current_boundaries ? "Current" : `Pre-${redistricted}`}</td>
      </tr>
    {/each}
  </tbody>
</table>
