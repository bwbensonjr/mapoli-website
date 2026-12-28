<script lang="ts">
  // All of an office's districts, in a political or a demographic view. The
  // view is kept in the URL's tab field, so it can be shared.
  import { getApp } from "../app.svelte";
  import Table, { type Column } from "../components/Table.svelte";
  import type { District } from "../data/types";
  import { capitalize, formatArea, formatShare, formatVoteShare, MISSING } from "../format";
  import { OFFICE_NAMES, type OfficeId } from "../layers";

  let { office }: { office: OfficeId } = $props();
  const app = getApp();
  const districts = $derived(app.atlas.districtsOf(office));
  const demographic = $derived(app.view.tab === "demographics");

  const share = (label: string, id: string, pick: (d: District) => number | null): Column<District> => ({
    id,
    label,
    text: (d) => formatShare(pick(d)),
    sort: pick,
    numeric: true,
  });

  const name: Column<District> = {
    id: "district",
    label: "District",
    text: (d) => d.short_name,
    sort: (d) => d.number,
    choose: true,
  };

  const political: Column<District>[] = [
    name,
    { id: "incumbent", label: "Incumbent", text: (d) => d.incumbent.name },
    { id: "party", label: "Party", text: (d) => d.incumbent.party },
    { id: "home", label: "Home town", text: (d) => d.incumbent.city_town ?? MISSING },
    {
      id: "won",
      label: "Winner's share",
      text: (d) => formatVoteShare(d.latest_election.winner.percent),
      sort: (d) => d.latest_election.winner.percent,
      numeric: true,
    },
    { id: "pvi", label: "PVI", text: (d) => d.pvi.label, sort: (d) => d.pvi.value, numeric: true },
  ];

  const demographicColumns: Column<District>[] = [
    name,
    {
      id: "area",
      label: "Area",
      text: (d) => formatArea(d.demographics.area_sq_mi),
      sort: (d) => d.demographics.area_sq_mi,
      numeric: true,
    },
    { id: "density", label: "Density type", text: (d) => capitalize(d.demographics.density_type) },
    share("Below poverty", "poverty", (d) => d.demographics.below_poverty),
    share("College degree", "college", (d) => d.demographics.college_degree),
    share("White working class", "wwc", (d) => d.demographics.white_working_class),
    share("Minority", "minority", (d) => d.demographics.minority),
    share("White", "white", (d) => d.demographics.white),
    share("Black", "black", (d) => d.demographics.black),
    share("Asian", "asian", (d) => d.demographics.asian),
    share("Hispanic", "hispanic", (d) => d.demographics.hispanic),
  ];
</script>

<h2 class="overview-heading" tabindex="-1">{OFFICE_NAMES[office]} districts</h2>
<fieldset class="view-switch">
  <legend class="visually-hidden">Table view</legend>
  <label>
    <input type="radio" name="office-view" checked={!demographic} onchange={() => app.view.setTab("overview")} />
    Political
  </label>
  <label>
    <input
      type="radio"
      name="office-view"
      checked={demographic}
      onchange={() => app.view.setTab("demographics")}
    />
    Demographic
  </label>
</fieldset>
{#key `${office}-${demographic}`}
  <Table
    caption={demographic
      ? `Demographics of ${OFFICE_NAMES[office]} districts, ${app.atlas.censusYear} ACS`
      : `${OFFICE_NAMES[office]} districts, incumbents, and PVI`}
    rows={districts}
    columns={demographic ? demographicColumns : political}
    rowId={(d) => d.id}
    onchoose={(id) => app.choose(id)}
    onhighlight={app.hover}
    onunhighlight={app.unhover}
    filterText={(d) =>
      [d.name, d.short_name, d.incumbent.name, d.incumbent.party, d.incumbent.city_town ?? ""].join(" ")}
    filterLabel="Filter districts"
    noun={["district", "districts"]}
  />
{/key}

<style>
  .view-switch {
    display: flex;
    gap: 1rem;
    border: none;
    padding: 0;
    margin: 0.5rem 0;
  }
</style>
