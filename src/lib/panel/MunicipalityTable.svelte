<script lang="ts">
  // All 351 cities and towns.
  import { getApp } from "../app.svelte";
  import Table, { type Column } from "../components/Table.svelte";
  import type { Municipality } from "../data/types";
  import { formatCount, MISSING } from "../format";

  const app = getApp();
  const columns: Column<Municipality>[] = [
    { id: "name", label: "City or town", text: (m) => m.name, choose: true },
    { id: "county", label: "County", text: (m) => m.county ?? MISSING },
    {
      id: "population",
      label: "Population",
      text: (m) => formatCount(m.demographics.population),
      sort: (m) => m.demographics.population,
      numeric: true,
    },
    { id: "pvi", label: "PVI", text: (m) => m.pvi.label, sort: (m) => m.pvi.value, numeric: true },
    {
      id: "state-rep",
      label: "State Rep districts",
      text: (m) => String(m.counts.state_rep),
      sort: (m) => m.counts.state_rep,
      numeric: true,
    },
  ];
</script>

<h2 class="overview-heading" tabindex="-1">Cities and towns</h2>
<Table
  caption="Massachusetts cities and towns"
  rows={app.atlas.municipalities}
  {columns}
  rowId={(m) => m.id}
  onchoose={(id) => app.choose(id)}
  onhighlight={app.hover}
  onunhighlight={app.unhover}
  filterText={(m) => `${m.name} ${m.county ?? ""}`}
  filterLabel="Filter by name or county"
  noun={["city or town", "cities and towns"]}
/>
