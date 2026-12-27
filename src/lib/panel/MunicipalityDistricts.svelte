<script lang="ts">
  // How each office divides a town: both population shares and the town's
  // precincts in each district.
  import { getApp } from "../app.svelte";
  import LoadError from "../components/LoadError.svelte";
  import Table, { type Column } from "../components/Table.svelte";
  import type { Overlap } from "../data/atlas";
  import type { Municipality } from "../data/types";
  import { formatPopShare } from "../format";
  import { OFFICE_COLUMNS, OFFICE_IDS, OFFICE_NAMES, type OfficeId } from "../layers";

  let { town }: { town: Municipality } = $props();
  const app = getApp();
  const rows = $derived(app.precinctRows);
  $effect(() => rows.ensure());

  function precinctsIn(districtId: string, office: OfficeId): string {
    const index = rows.value;
    if (!index) return "";
    return index
      .in(town.id)
      .filter((p) => p.districts[OFFICE_COLUMNS[office]] === districtId)
      .map((p) => p.short_name)
      .join(", ");
  }

  function columns(office: OfficeId): Column<Overlap>[] {
    return [
      { id: "district", label: "District", text: (o) => app.atlas.name(o.other), choose: true },
      {
        id: "incumbent",
        label: "Incumbent",
        text: (o) => {
          const d = app.atlas.district(o.other);
          return d ? `${d.incumbent.name} (${d.incumbent.party_code})` : "";
        },
      },
      {
        id: "share-town",
        label: `Share of ${town.name}`,
        text: (o) => (o.selfWithinOther ? `All (${formatPopShare(o.shareOfSelf)})` : formatPopShare(o.shareOfSelf)),
        sort: (o) => o.shareOfSelf,
        numeric: true,
      },
      {
        id: "share-district",
        label: "Share of district",
        text: (o) => formatPopShare(o.shareOfOther),
        sort: (o) => o.shareOfOther,
        numeric: true,
      },
      { id: "precincts", label: "Precincts", text: (o) => precinctsIn(o.other, office) },
    ];
  }
</script>

<p class="note">
  Shares are of population, from census estimates for each precinct. Precincts are listed as ward and
  precinct, or by number in towns without wards.
</p>
{#if rows.status === "error" && rows.error}
  <LoadError error={rows.error} onretry={() => rows.ensure()} />
{:else if rows.status !== "ready"}
  <p role="status">Loading the precinct lists...</p>
{:else}
  {#each OFFICE_IDS as office (office)}
    <section class="section">
      <Table
        caption="{OFFICE_NAMES[office]} districts in {town.name}"
        rows={app.atlas.overlaps(town.id, office)}
        columns={columns(office)}
        rowId={(o) => o.other}
        onchoose={(id) => app.choose(id)}
        onhighlight={app.hover}
        onunhighlight={app.unhover}
        noun={["district", "districts"]}
      />
    </section>
  {/each}
{/if}
