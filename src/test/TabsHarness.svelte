<script lang="ts">
  import Tabs from "../lib/components/Tabs.svelte";

  const tabs = [
    { id: "overview", label: "Overview" },
    { id: "elections", label: "Elections" },
    { id: "places", label: "Places" },
  ];
  let active = $state("overview");
</script>

<Tabs {tabs} {active} label="Test details" idPrefix="test" onselect={(id) => (active = id)}>
  {#snippet children(tab)}
    <p>Showing {tab}</p>
  {/snippet}
</Tabs>
