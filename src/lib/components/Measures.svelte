<script lang="ts">
  // The census measures shared by districts, towns, and precincts.
  import type { Demographics } from "../data/types";
  import { capitalize, formatAge, formatArea, formatCount, formatMoney, formatShare } from "../format";

  let {
    demographics,
    censusYear,
    densityType,
  }: {
    demographics: Demographics;
    censusYear: number;
    /** Districts only. */
    densityType?: string | null;
  } = $props();

  const shares = $derived([
    ["Below poverty", demographics.below_poverty],
    ["College degree", demographics.college_degree],
    ["White working class", demographics.white_working_class],
    ["Minority", demographics.minority],
    ["White", demographics.white],
    ["Black", demographics.black],
    ["Asian", demographics.asian],
    ["Hispanic", demographics.hispanic],
  ] as const);
</script>

<dl class="facts">
  <dt>Population</dt>
  <dd>{formatCount(demographics.population)}</dd>
  <dt>Area</dt>
  <dd>{formatArea(demographics.area_sq_mi)}</dd>
  {#if densityType !== undefined}
    <dt>Density type</dt>
    <dd>{capitalize(densityType)}</dd>
  {/if}
  <dt>Median household income</dt>
  <dd>{formatMoney(demographics.median_household_income)}</dd>
  <dt>Median age</dt>
  <dd>{formatAge(demographics.median_age)}</dd>
  {#each shares as [label, value] (label)}
    <dt>{label}</dt>
    <dd>{formatShare(value)}</dd>
  {/each}
</dl>
<p class="note">
  From the U.S. Census Bureau's American Community Survey, 5-year estimates for {censusYear}.
</p>
