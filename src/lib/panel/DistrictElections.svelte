<script lang="ts">
  // Every election for the district, newest first, from the office's history
  // file, which loads the first time this tab opens.
  import { getApp } from "../app.svelte";
  import CandidateCell from "../components/CandidateCell.svelte";
  import LoadError from "../components/LoadError.svelte";
  import type { District, Election } from "../data/types";
  import { formatDate, formatVoteShare, partyAndTown } from "../format";

  let { district }: { district: District } = $props();
  const app = getApp();
  const resource = $derived(app.elections[district.office]);
  $effect(() => resource.ensure());

  const elections = $derived(resource.value?.districts[district.id] ?? null);
  const current = $derived(elections?.filter((e) => e.current_boundaries) ?? []);
  const earlier = $derived(elections?.filter((e) => !e.current_boundaries) ?? []);
  const since = $derived(app.atlas.office(district.office).current_boundaries_since);
</script>

{#snippet rows(list: Election[])}
  {#each list as e (e.date + (e.special ? "s" : ""))}
    <tr>
      <td class="date">
        {formatDate(e.date)}{#if e.special}<span class="tag">Special</span>{/if}
        {#if !["dem", "gop", "third_party"].includes(e.winner.role)}
          <div class="note">
            Won by <strong>{e.winner.name}</strong> {e.winner.role === "write_in" ? "(write-in)" : partyAndTown(e.winner.party, e.winner.city_town)},
            {formatVoteShare(e.winner.percent)}
          </div>
        {/if}
      </td>
      <td data-label="Democrat" class={{ empty: !e.dem }}>
        <CandidateCell candidate={e.dem} winner={e.winner.role === "dem"} />
      </td>
      <td data-label="Republican" class={{ empty: !e.gop }}>
        <CandidateCell candidate={e.gop} winner={e.winner.role === "gop"} />
      </td>
      <td data-label="Third party" class={{ empty: !e.third_party }}>
        <CandidateCell candidate={e.third_party} winner={e.winner.role === "third_party"} />
      </td>
    </tr>
  {/each}
{/snippet}

{#snippet table(list: Election[], caption: string)}
  <div class="elections-wrap">
    <table class="simple-table elections">
      <caption>{caption}</caption>
      <thead>
        <tr>
          <th scope="col">Date</th>
          <th scope="col">Democrat</th>
          <th scope="col">Republican</th>
          <th scope="col">Third party</th>
        </tr>
      </thead>
      <tbody>{@render rows(list)}</tbody>
    </table>
  </div>
{/snippet}

{#if resource.status === "error" && resource.error}
  <LoadError error={resource.error} onretry={() => resource.ensure()} />
{:else if resource.status !== "ready"}
  <p role="status">Loading the election history...</p>
{:else if !elections || elections.length === 0}
  <p>No elections are recorded for this district.</p>
{:else}
  {#if current.length}
    {@render table(current, `Elections under the current boundaries, newest first`)}
  {/if}
  {#if earlier.length}
    <p class="boundary-note">
      Elections before {formatDate(since)} were held under earlier boundaries for the district of the same
      name.
    </p>
    {@render table(earlier, "Elections under earlier boundaries, newest first")}
  {/if}
{/if}

<style>
  /* Four columns do not fit a narrow panel, so there each election becomes a
     card: the date, then one labeled line per candidate who ran. */
  .elections-wrap {
    container-type: inline-size;
  }

  .elections {
    margin: 0.5rem 0 1rem;
  }

  .elections td.date {
    white-space: nowrap;
  }

  @container (max-width: 28rem) {
    .elections thead {
      position: absolute;
      width: 1px;
      height: 1px;
      overflow: hidden;
      clip-path: inset(50%);
      white-space: nowrap;
    }

    .elections tbody tr {
      display: block;
      border-bottom: 1px solid var(--border);
      padding: 0.4rem 0;
    }

    .elections td {
      display: grid;
      grid-template-columns: 6.5rem minmax(0, 1fr);
      gap: 0.5rem;
      border: none;
      padding: 0.1rem 0.4rem;
    }

    .elections td::before {
      content: attr(data-label);
      color: var(--muted);
    }

    .elections td.date {
      display: block;
      font-weight: 600;
      white-space: normal;
    }

    .elections td.date::before {
      content: none;
    }

    .elections td.empty {
      display: none;
    }
  }

  .elections .note {
    white-space: normal;
  }

  .boundary-note {
    border-left: 3px solid var(--border);
    padding-left: 0.6rem;
    color: var(--muted);
  }
</style>
