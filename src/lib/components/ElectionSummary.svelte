<script lang="ts">
  // A one-line summary of an election: its date and each candidate's share.
  import type { Election } from "../data/types";
  import { formatDate, formatShare } from "../format";
  import CandidateCell from "./CandidateCell.svelte";

  let { election }: { election: Election } = $props();
  const others = $derived(!["dem", "gop", "third_party"].includes(election.winner.role));
</script>

<span class="election">
  <span>{formatDate(election.date)}{#if election.special}<span class="tag">Special</span>{/if}</span>
  {#if election.dem}<CandidateCell candidate={election.dem} winner={election.winner.role === "dem"} showParty />{/if}
  {#if election.gop}<CandidateCell candidate={election.gop} winner={election.winner.role === "gop"} showParty />{/if}
  {#if election.third_party}
    <CandidateCell candidate={election.third_party} winner={election.winner.role === "third_party"} showParty />
  {/if}
  {#if others}
    <span>Won by <strong>{election.winner.name}</strong> ({election.winner.role === "write_in" ? "write-in" : election.winner.party}), {formatShare(election.winner.percent)}</span>
  {/if}
</span>

<style>
  .election {
    display: flex;
    flex-wrap: wrap;
    gap: 0.15rem 0.9rem;
  }
</style>
