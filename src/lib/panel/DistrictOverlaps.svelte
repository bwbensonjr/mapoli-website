<script lang="ts">
  // For each of the other offices, the districts that share population with
  // this one, with both shares and whether one lies inside the other.
  import { getApp } from "../app.svelte";
  import Table, { type Column } from "../components/Table.svelte";
  import type { Overlap } from "../data/atlas";
  import type { District } from "../data/types";
  import { formatPopShare } from "../format";
  import { OFFICE_IDS, OFFICE_NAMES } from "../layers";

  let { district }: { district: District } = $props();
  const app = getApp();
  const others = $derived(OFFICE_IDS.filter((office) => office !== district.office));

  function containment(o: Overlap): string {
    const other = app.atlas.name(o.other);
    if (o.selfWithinOther && o.otherWithinSelf) return "Same area";
    if (o.selfWithinOther) return `${district.short_name} is entirely inside ${other}`;
    if (o.otherWithinSelf) return `${other} is entirely inside ${district.short_name}`;
    return "Partial overlap";
  }

  const columns: Column<Overlap>[] = $derived([
    { id: "district", label: "District", text: (o) => app.atlas.name(o.other), choose: true },
    { id: "incumbent", label: "Incumbent", text: (o) => app.atlas.district(o.other)?.incumbent.name ?? "" },
    { id: "party", label: "Party", text: (o) => app.atlas.district(o.other)?.incumbent.party ?? "" },
    {
      id: "share-self",
      label: `Share of ${district.short_name}`,
      text: (o) => formatPopShare(o.shareOfSelf),
      sort: (o) => o.shareOfSelf,
      numeric: true,
    },
    {
      id: "share-other",
      label: "Share of that district",
      text: (o) => formatPopShare(o.shareOfOther),
      sort: (o) => o.shareOfOther,
      numeric: true,
    },
    { id: "containment", label: "Containment", text: containment },
  ]);
</script>

<p class="note">Shares are of each district's population, from census estimates for each precinct.</p>
{#each others as office (office)}
  <section class="section">
    <Table
      caption="{OFFICE_NAMES[office]} districts"
      rows={app.atlas.overlaps(district.id, office)}
      {columns}
      rowId={(o) => o.other}
      onchoose={(id) => app.choose(id)}
      onhighlight={app.hover}
      onunhighlight={app.unhover}
      noun={["district", "districts"]}
    />
  </section>
{/each}
