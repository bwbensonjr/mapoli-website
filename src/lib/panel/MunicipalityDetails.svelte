<script lang="ts">
  import { getApp } from "../app.svelte";
  import Measures from "../components/Measures.svelte";
  import Tabs from "../components/Tabs.svelte";
  import type { Municipality } from "../data/types";
  import MunicipalityDistricts from "./MunicipalityDistricts.svelte";
  import MunicipalityOverview from "./MunicipalityOverview.svelte";
  import MunicipalityPrecincts from "./MunicipalityPrecincts.svelte";
  import MunicipalityVoting from "./MunicipalityVoting.svelte";

  let { town }: { town: Municipality } = $props();
  const app = getApp();
  const TABS = [
    { id: "overview", label: "Overview" },
    { id: "districts", label: "Districts" },
    { id: "voting", label: "Voting" },
    { id: "demographics", label: "Demographics" },
    { id: "precincts", label: "Precincts" },
  ];
  const active = $derived(TABS.some((t) => t.id === app.view.tab) ? app.view.tab : "overview");
</script>

<Tabs tabs={TABS} {active} label="{town.name} details" idPrefix="town" onselect={(id) => app.view.setTab(id)}>
  {#snippet children(tab)}
    {#if tab === "districts"}
      <MunicipalityDistricts {town} />
    {:else if tab === "voting"}
      <MunicipalityVoting {town} />
    {:else if tab === "demographics"}
      <Measures demographics={town.demographics} censusYear={app.atlas.censusYear} />
    {:else if tab === "precincts"}
      <MunicipalityPrecincts {town} />
    {:else}
      <MunicipalityOverview {town} />
    {/if}
  {/snippet}
</Tabs>
