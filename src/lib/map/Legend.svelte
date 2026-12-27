<script lang="ts">
  // The legend for the base layer's shading, read from the same scale objects
  // the map uses.
  import { getApp } from "../app.svelte";
  import { LAYER_NAMES } from "../layers";
  import { legendFor, PVI_CLAMP, PVI_STOPS, swatchBackground } from "../shading";

  const app = getApp();
  const legend = $derived(legendFor(app.view.shading));
  const gradient = $derived(
    `linear-gradient(to right, ${PVI_STOPS.map(
      (s) => `${s.color} ${((s.value + PVI_CLAMP) / (2 * PVI_CLAMP)) * 100}%`,
    ).join(", ")})`,
  );
</script>

{#if legend}
  <section class="legend" aria-label="Legend">
    <p class="title">{legend.title}<span class="muted">, {LAYER_NAMES[app.view.base]}</span></p>
    {#if legend.ramp}
      <div class="ramp" style:background={gradient} aria-hidden="true"></div>
      <ul class="ticks">
        {#each legend.ramp as tick (tick.label)}
          <li>{tick.label}</li>
        {/each}
      </ul>
    {/if}
    {#if legend.note}<p class="note">{legend.note}</p>{/if}
    <ul class="items">
      {#each legend.items as item (item.label)}
        <li><span class="swatch" style:background={swatchBackground(item.fill)}></span>{item.label}</li>
      {/each}
    </ul>
  </section>
{/if}

<style>
  .legend {
    position: absolute;
    left: 0.5rem;
    bottom: 1.6rem;
    z-index: 900;
    background: rgb(255 255 255 / 92%);
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.4rem 0.6rem;
    font-size: 0.75rem;
    max-width: calc(100% - 1rem);
    width: 17rem;
  }

  .title {
    margin: 0 0 0.25rem;
    font-weight: 600;
  }

  .title .muted {
    font-weight: 400;
  }

  .ramp {
    height: 10px;
    border-radius: 2px;
    border: 1px solid rgb(0 0 0 / 15%);
  }

  .ticks {
    display: flex;
    justify-content: space-between;
    list-style: none;
    margin: 0.15rem 0 0.3rem;
    padding: 0;
    gap: 0.25rem;
  }

  .ticks li {
    text-align: center;
    flex: 1;
  }

  .ticks li:first-child {
    text-align: left;
  }

  .ticks li:last-child {
    text-align: right;
  }

  .note {
    margin: 0 0 0.25rem;
    font-size: 0.7rem;
  }

  .items {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.75rem;
    list-style: none;
    margin: 0;
    padding: 0;
  }

  .items li {
    display: flex;
    align-items: center;
    gap: 0.3rem;
  }

  .swatch {
    display: inline-block;
    width: 14px;
    height: 10px;
    border: 1px solid rgb(0 0 0 / 25%);
    border-radius: 2px;
  }
</style>
