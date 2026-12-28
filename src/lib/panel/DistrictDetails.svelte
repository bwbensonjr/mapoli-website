<script lang="ts">
  import { getApp } from "../app.svelte";
  import Measures from "../components/Measures.svelte";
  import Tabs from "../components/Tabs.svelte";
  import type { District } from "../data/types";
  import DistrictOverlaps from "./DistrictOverlaps.svelte";
  import DistrictOverview from "./DistrictOverview.svelte";
  import DistrictMunicipalities from "./DistrictMunicipalities.svelte";
  import DistrictPviHistory from "./DistrictPviHistory.svelte";

  let { district }: { district: District } = $props();
  const app = getApp();
  const TABS = [
    { id: "overview", label: "Overview" },
    { id: "pvi", label: "PVI history" },
    { id: "demographics", label: "Demographics" },
    { id: "municipalities", label: "Municipalities" },
    { id: "overlaps", label: "Overlaps" },
  ];
  const active = $derived(TABS.some((t) => t.id === app.view.tab) ? app.view.tab : "overview");
</script>

<Tabs tabs={TABS} {active} label="{district.short_name} details" idPrefix="district" onselect={(id) => app.view.setTab(id)}>
  {#snippet children(tab)}
    {#if tab === "pvi"}
      <DistrictPviHistory {district} />
    {:else if tab === "demographics"}
      <Measures
        demographics={district.demographics}
        densityType={district.demographics.density_type}
        censusYear={app.atlas.censusYear}
      />
    {:else if tab === "municipalities"}
      <DistrictMunicipalities {district} />
    {:else if tab === "overlaps"}
      <DistrictOverlaps {district} />
    {:else}
      <DistrictOverview {district} />
    {/if}
  {/snippet}
</Tabs>
