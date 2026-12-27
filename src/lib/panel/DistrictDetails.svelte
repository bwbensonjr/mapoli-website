<script lang="ts">
  import { getApp } from "../app.svelte";
  import Measures from "../components/Measures.svelte";
  import Tabs from "../components/Tabs.svelte";
  import type { District } from "../data/types";
  import DistrictElections from "./DistrictElections.svelte";
  import DistrictOverlaps from "./DistrictOverlaps.svelte";
  import DistrictOverview from "./DistrictOverview.svelte";
  import DistrictPlaces from "./DistrictPlaces.svelte";

  let { district }: { district: District } = $props();
  const app = getApp();
  const TABS = [
    { id: "overview", label: "Overview" },
    { id: "elections", label: "Elections" },
    { id: "demographics", label: "Demographics" },
    { id: "places", label: "Places" },
    { id: "overlaps", label: "Overlaps" },
  ];
  const active = $derived(TABS.some((t) => t.id === app.view.tab) ? app.view.tab : "overview");
</script>

<Tabs tabs={TABS} {active} label="{district.short_name} details" idPrefix="district" onselect={(id) => app.view.setTab(id)}>
  {#snippet children(tab)}
    {#if tab === "elections"}
      <DistrictElections {district} />
    {:else if tab === "demographics"}
      <Measures
        demographics={district.demographics}
        densityType={district.demographics.density_type}
        censusYear={app.atlas.censusYear}
      />
    {:else if tab === "places"}
      <DistrictPlaces {district} />
    {:else if tab === "overlaps"}
      <DistrictOverlaps {district} />
    {:else}
      <DistrictOverview {district} />
    {/if}
  {/snippet}
</Tabs>
