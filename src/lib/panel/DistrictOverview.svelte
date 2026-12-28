<script lang="ts">
  import type { District } from "../data/types";
  import { candidateLabel, formatArea, formatCount, formatDate } from "../format";
  import { OFFICE_NAMES } from "../layers";
  import DistrictElections from "./DistrictElections.svelte";

  let { district }: { district: District } = $props();
  const incumbent = $derived(district.incumbent);
</script>

<dl class="facts">
  <dt>Name</dt>
  <dd>{district.name}</dd>
  <dt>Office</dt>
  <dd>{OFFICE_NAMES[district.office]}</dd>
  <dt>Incumbent</dt>
  <dd>
    {candidateLabel(incumbent)}
  </dd>
  <dt>Last elected</dt>
  <dd>{formatDate(incumbent.elected)}{incumbent.special ? ", in a special election" : ""}</dd>
  <dt>PVI</dt>
  <dd><strong>{district.pvi.label}</strong></dd>
  <dt>Population</dt>
  <dd>{formatCount(district.demographics.population)}</dd>
  <dt>Area</dt>
  <dd>{formatArea(district.demographics.area_sq_mi)}</dd>
  <dt>Cities and towns</dt>
  <dd>{district.counts.municipalities}</dd>
  <dt>Precincts</dt>
  <dd>{district.counts.precincts}</dd>
</dl>

<section class="section" aria-labelledby="district-summary">
  <h3 id="district-summary">Summary</h3>
  <p>{district.summary.text}</p>
  <p class="note">Summary in effect since {formatDate(district.summary.effective_date)}.</p>
</section>

<section class="section" aria-labelledby="district-elections">
  <h3 id="district-elections">Elections</h3>
  <DistrictElections {district} />
</section>
