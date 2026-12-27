<script lang="ts">
  // One candidate in an election row: the name, emphasized for the winner, and
  // the share of the vote.
  import type { Candidate } from "../data/types";
  import { formatShare } from "../format";

  let {
    candidate,
    winner,
    showParty = false,
  }: { candidate: Candidate | null; winner: boolean; showParty?: boolean } = $props();
</script>

{#if candidate}
  <span class="candidate">
    {#if winner}
      <strong>{candidate.name}</strong><span class="visually-hidden">{" (winner)"}</span>
    {:else}
      {candidate.name}
    {/if}
    {#if showParty}<span class="muted">({candidate.party})</span>{/if}
    <span class={["share", { won: winner }]}>{formatShare(candidate.percent)}</span>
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
