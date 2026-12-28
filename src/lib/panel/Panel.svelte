<script lang="ts">
  // The detail panel: the selected feature's details, or the base layer's
  // overview when nothing is selected.
  import { tick } from "svelte";
  import { getApp } from "../app.svelte";
  import LoadError from "../components/LoadError.svelte";
  import { FEATURE_KINDS, isOffice, layerOf } from "../layers";
  import DistrictDetails from "./DistrictDetails.svelte";
  import LocationDetails from "./LocationDetails.svelte";
  import MunicipalityDetails from "./MunicipalityDetails.svelte";
  import MunicipalityTable from "./MunicipalityTable.svelte";
  import OfficeTable from "./OfficeTable.svelte";
  import PrecinctDetails from "./PrecinctDetails.svelte";
  import PrecinctPrompt from "./PrecinctPrompt.svelte";

  const app = getApp();
  const selected = $derived(app.view.selected);
  const layer = $derived(selected ? layerOf(selected) : null);
  const district = $derived(selected && isOffice(layer) ? app.atlas.district(selected) : undefined);
  const town = $derived(selected && layer === "city-town" ? app.atlas.municipality(selected) : undefined);
  const rows = app.precinctRows;
  $effect(() => {
    if (layer === "precinct") rows.ensure();
  });
  const precinct = $derived(selected && layer === "precinct" ? rows.value?.get(selected) : undefined);
  const waiting = $derived(layer === "precinct" && !precinct && rows.status !== "ready");
  const missing = $derived(selected !== null && !district && !town && !precinct && !waiting);
  const heading = $derived(district?.short_name ?? town?.name ?? precinct?.name ?? "");
  const at = $derived(app.view.at);
  const location = $derived(app.location);
  const pinLabel = $derived(app.pinLabel);

  let panel: HTMLElement;
  let first = true;

  // When a choice in the panel replaces the content that held the focus, as
  // choosing a row or pressing Close does, move the focus to the new heading
  // (the details or the overview) so keyboard users keep their place.
  $effect(() => {
    void selected;
    void at;
    if (first) {
      first = false;
      return;
    }
    tick().then(() => {
      const active = document.activeElement;
      const heading = panel.querySelector<HTMLElement>("h2");
      if (heading && (active === document.body || active === null || panel.contains(active))) {
        // Show the panel from its top, with the Close button, rather than
        // scrolling just far enough to bring the heading into view.
        heading.focus({ preventScroll: true });
        panel.scrollIntoView?.({ block: "start" });
      }
    });
  });
</script>

<div class="panel-content" bind:this={panel}>
  {#if location && pinLabel && selected}
    <button type="button" class="link-button back" onclick={() => app.view.select(null)}>
      Back to {app.pinnedAddress ?? "the pinned location"}
    </button>
  {/if}
  {#if layer && (district || town || precinct)}
    <header class="details-header">
      <div>
        <p class="kind">{FEATURE_KINDS[layer]}</p>
        <h2 tabindex="-1">{heading}</h2>
      </div>
      <button type="button" class="plain-button" aria-label="Close details" onclick={() => app.view.select(null)}>
        Close
      </button>
    </header>
    {#if district}
      {#key district.id}<DistrictDetails {district} />{/key}
    {:else if town}
      {#key town.id}<MunicipalityDetails {town} />{/key}
    {:else if precinct}
      <PrecinctDetails {precinct} />
    {/if}
  {:else if waiting && rows.status === "error" && rows.error}
    <LoadError error={rows.error} onretry={() => rows.ensure()} />
  {:else if waiting}
    <p role="status">Loading the precinct data...</p>
  {:else if at && location && pinLabel && !selected}
    {#key `${at[0]},${at[1]}`}<LocationDetails {at} {location} label={pinLabel} />{/key}
  {:else}
    {#if at && !location}
      <p class="not-found" role="alert">
        The pinned location is not inside a Massachusetts city or town. The rest of the view in the link was applied.
      </p>
    {/if}
    {#if missing}
      <p class="not-found" role="alert">
        No feature named "{selected}" was found. The rest of the view in the link was applied.
      </p>
    {/if}
    {#if app.view.base === "city-town"}
      <MunicipalityTable />
    {:else if app.view.base === "precinct"}
      <PrecinctPrompt />
    {:else}
      {#key app.view.base}<OfficeTable office={app.view.base} />{/key}
    {/if}
  {/if}
</div>

<style>
  .panel-content {
    padding: 0.75rem 1rem 2rem;
  }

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

  .back {
    display: inline-block;
    margin-bottom: 0.5rem;
    font-size: 0.9rem;
  }

  .not-found {
    border: 1px solid #e3c87d;
    background: #fff8e5;
    border-radius: 6px;
    padding: 0.5rem 0.75rem;
  }

  :global(.overview-heading) {
    font-size: 1.2rem;
    margin-bottom: 0.25rem;
  }

  :global(.overview-heading:focus) {
    outline: none;
  }

  :global(.overview-heading:focus-visible) {
    outline: 2px solid var(--focus);
  }
</style>
