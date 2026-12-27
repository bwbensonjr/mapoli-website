<script lang="ts">
  // Every precinct piece in a town, with its four districts and population.
  import { getApp } from "../app.svelte";
  import LoadError from "../components/LoadError.svelte";
  import Table, { type Column } from "../components/Table.svelte";
  import type { Municipality, Precinct } from "../data/types";
  import { formatCount } from "../format";

  let { town }: { town: Municipality } = $props();
  const app = getApp();
  const rows = $derived(app.precinctRows);
  $effect(() => rows.ensure());
  const precincts = $derived(rows.value?.in(town.id) ?? []);
  const warded = $derived(precincts.some((p) => p.ward !== null));

  const columns = $derived.by(() => {
    const name = (id: string) => app.atlas.name(id);
    const list: Column<Precinct>[] = [
      { id: "precinct", label: "Precinct", text: (p) => p.precinct, choose: true },
      { id: "state-rep", label: "State Rep", text: (p) => name(p.districts.state_rep) },
      { id: "state-senate", label: "State Senate", text: (p) => name(p.districts.state_senate) },
      { id: "gov-council", label: "Gov. Council", text: (p) => name(p.districts.gov_council) },
      { id: "us-house", label: "U.S. House", text: (p) => name(p.districts.us_house) },
      {
        id: "population",
        label: "Population",
        text: (p) => formatCount(p.demographics.population),
        sort: (p) => p.demographics.population,
        numeric: true,
      },
    ];
    if (warded) list.unshift({ id: "ward", label: "Ward", text: (p) => p.ward ?? "" });
    return list;
  });
</script>

{#if rows.status === "error" && rows.error}
  <LoadError error={rows.error} onretry={() => rows.ensure()} />
{:else if rows.status !== "ready"}
  <p role="status">Loading the precincts...</p>
{:else}
  <Table
    caption="Precincts in {town.name}"
    rows={precincts}
    {columns}
    rowId={(p) => p.id}
    onchoose={(id) => app.choose(id)}
    onhighlight={app.hover}
    onunhighlight={app.unhover}
    noun={["precinct", "precincts"]}
  />
{/if}
