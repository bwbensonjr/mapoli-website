<script lang="ts">
  // One candidate in an election row: the name, emphasized for the winner, the
  // party and home town, as "Thomas M. Stanley (D-Waltham)", and the share of
  // the vote.
  import type { Candidate } from "../data/types";
  import { formatVoteShare, partyAndTown } from "../format";

  let { candidate, winner }: { candidate: Candidate | null; winner: boolean } = $props();
</script>

{#if candidate}
  <span class="candidate">
    <span>
      {#if winner}<strong>{candidate.name}</strong>{:else}{candidate.name}{/if}
      {partyAndTown(candidate.party, candidate.city_town)}{#if winner}<span class="visually-hidden"
          >{" (winner)"}</span
        >{/if}
    </span>
    <span class={["share", { won: winner }]}>{formatVoteShare(candidate.percent)}</span>
  </span>
{/if}

<style>
  .candidate {
    display: inline-flex;
    flex-wrap: wrap;
    gap: 0 0.35rem;
  }

  .share {
    color: var(--muted);
    font-variant-numeric: tabular-nums;
  }

  .share.won {
    color: var(--text);
    font-weight: 600;
  }
</style>
