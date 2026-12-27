<script lang="ts">
  // Presidential votes by year for a town or a precinct, with the two-party
  // Democratic share and the PVI that pairs each election with the one before.
  import type { PresidentialYear } from "../data/types";
  import { formatCount, formatShare } from "../format";

  let { years, caption }: { years: PresidentialYear[]; caption: string } = $props();
</script>

<div class="presidential">
  <table class="simple-table">
    <caption>{caption}</caption>
    <thead>
      <tr>
        <th scope="col">Year</th>
        <th scope="col" class="numeric">Democratic</th>
        <th scope="col" class="numeric">Republican</th>
        <th scope="col" class="numeric">Democratic share</th>
        <th scope="col">PVI</th>
      </tr>
    </thead>
    <tbody>
      {#each years as year (year.year)}
        <tr>
          <td>{year.year}</td>
          <td class="numeric">{formatCount(year.dem_votes)}</td>
          <td class="numeric">{formatCount(year.gop_votes)}</td>
          <td class="numeric">{formatShare(year.dem_share)}</td>
          <td>{year.pvi?.label ?? ""}</td>
        </tr>
      {/each}
    </tbody>
  </table>
</div>
<p class="note">The Democratic share is of the two-party vote.</p>

<style>
  /* Five columns only just fit a narrow panel, so there the cells give up
     some padding, and the text shrinks a little, rather than push the table
     past the edge. Boston's six-digit totals need both. */
  .presidential {
    container-type: inline-size;
  }

  @container (max-width: 24rem) {
    table {
      font-size: 0.8rem;
    }

    th,
    td {
      padding-inline: 0.15rem;
    }
  }
</style>
