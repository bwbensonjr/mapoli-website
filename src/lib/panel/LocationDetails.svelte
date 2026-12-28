<script lang="ts">
  // What contains the pinned address: its town, ward and precinct, and its
  // district for each office, with a note when it is near a boundary.
  import { getApp } from "../app.svelte";
  import FeatureButton from "../components/FeatureButton.svelte";
  import LoadError from "../components/LoadError.svelte";
  import type { PointLocation } from "../data/locate";
  import { featureAt, NEAR_BOUNDARY_METERS } from "../data/locate";
  import { candidateLabel } from "../format";
  import { LAYER_NAMES, OFFICE_IDS, OFFICE_NAMES } from "../layers";

  /** The Secretary of the Commonwealth's lookup of a voter's districts. */
  const OFFICIAL_LOOKUP = "https://www.sec.state.ma.us/WhereDoIVoteMA/WhereDoIVote";

  let { at, location, label }: { at: [number, number]; location: PointLocation; label: string } = $props();
  const app = getApp();
  $effect(() => app.loadPrecinctLookup());

  const shapes = app.precinctShapes;
  const rows = app.precinctRows;
  const town = $derived(app.atlas.municipality(location.town.id));
  const precinctId = $derived(shapes.value ? featureAt(shapes.value, at[1], at[0])?.id : undefined);
  const precinct = $derived(precinctId && rows.value ? rows.value.get(precinctId) : undefined);
  const precinctError = $derived(
    shapes.status === "error" ? shapes.error : rows.status === "error" ? rows.error : null,
  );
  const precinctLoading = $derived(shapes.status !== "ready" || rows.status !== "ready");
  const offices = $derived(
    OFFICE_IDS.map((office) => {
      const feature = location.districts[office];
      return { office, district: feature ? app.atlas.district(feature.id) : undefined };
    }),
  );
  const nearNames = $derived(location.near.map((layer) => LAYER_NAMES[layer]));

  function list(names: string[]): string {
    if (names.length <= 1) return names.join("");
    return `${names.slice(0, -1).join(", ")} and ${names.at(-1)}`;
  }
</script>

<header class="details-header">
  <div>
    <p class="kind">Address</p>
    <h2 tabindex="-1">{label}</h2>
  </div>
  <button type="button" class="plain-button" aria-label="Remove the address pin" onclick={() => app.view.clearPin()}>
    Clear
  </button>
</header>

<table class="location">
  <caption class="visually-hidden">The city or town, precinct, and districts that contain this address</caption>
  <tbody>
    <tr>
      <th scope="row">City or town</th>
      <td colspan="2"><FeatureButton id={location.town.id}>{town?.name ?? location.town.id}</FeatureButton></td>
    </tr>
    <tr>
      <th scope="row">Ward and precinct</th>
      <td colspan="2">
        {#if precinct}
          <FeatureButton id={precinct.id}>{precinct.name}</FeatureButton>
        {:else if precinctError}
          <LoadError error={precinctError} onretry={() => app.loadPrecinctLookup()} />
        {:else if precinctLoading}
          <span role="status">Loading the precinct...</span>
        {:else}
          <span class="muted">Not found</span>
        {/if}
      </td>
    </tr>
    {#each offices as { office, district } (office)}
      <tr>
        <th scope="row">{OFFICE_NAMES[office]}</th>
        {#if district}
          <td><FeatureButton id={district.id}>{district.short_name}</FeatureButton></td>
          <td>{candidateLabel(district.incumbent)}</td>
        {:else}
          <td colspan="2" class="muted">Not found</td>
        {/if}
      </tr>
    {/each}
  </tbody>
</table>

{#if nearNames.length}
  <p class="near" role="note">
    This address is within {NEAR_BOUNDARY_METERS} meters of a {list(nearNames)} boundary. The map's boundaries
    are simplified, so check the
    <a href={OFFICIAL_LOOKUP} target="_blank" rel="noopener noreferrer">Secretary of the Commonwealth's voter lookup</a>
    for the official districts.
  </p>
{/if}

<style>
  .details-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  .kind {
    margin: 0;
    color: var(--muted);
    font-size: 0.85rem;
  }

  h2 {
    font-size: 1.35rem;
  }

  h2:focus {
    outline: none;
  }

  h2:focus-visible {
    outline: 2px solid var(--focus);
  }

  .location {
    width: 100%;
    margin-top: 0.75rem;
    border-collapse: collapse;
  }

  th,
  td {
    text-align: left;
    vertical-align: top;
    padding: 0.4rem 0.5rem 0.4rem 0;
    border-bottom: 1px solid var(--border);
  }

  th {
    color: var(--muted);
    font-weight: 500;
    white-space: nowrap;
  }

  .muted {
    color: var(--muted);
  }

  .near {
    margin-top: 0.75rem;
    border: 1px solid #e3c87d;
    background: #fff8e5;
    border-radius: 6px;
    padding: 0.5rem 0.75rem;
  }
</style>
