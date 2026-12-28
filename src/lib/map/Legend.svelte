<script lang="ts">
  // The legend for the shaded layer's shading, read from the same scale objects
  // the map uses.
  import { getApp } from "../app.svelte";
  import { LAYER_NAMES } from "../layers";
  import { fillOpacity, legendFor, PVI_CLAMP, PVI_STOPS, swatchBackground } from "../shading";

  const app = getApp();
  const legend = $derived(legendFor(app.view.effectiveShading));
  // Colors are drawn as translucent as the map's fills, so they match.
  const opacity = $derived(fillOpacity(app.view.effectiveShading, false, app.view.opacity));
  const gradient = $derived(
    `linear-gradient(to right, ${PVI_STOPS.map(
      (s) => `${s.color} ${((s.value + PVI_CLAMP) / (2 * PVI_CLAMP)) * 100}%`,
    ).join(", ")})`,
  );
</script>

<section class="legend" aria-label="Legend">
  <p class="title">{legend.title}<span class="muted">, {LAYER_NAMES[app.view.shadedLayer]}</span></p>
  {#if legend.ramp}
    <div class="ramp" aria-hidden="true">
      <div class="fill" style:background={gradient} style:opacity></div>
    </div>
    <ul class="ticks">
      {#each legend.ramp as tick (tick.label)}
        <li>{tick.label}</li>
      {/each}
    </ul>
  {/if}
  {#if legend.note}<p class="note">{legend.note}</p>{/if}
  {#if legend.items.length}
    <ul class="items">
      {#each legend.items as item (item.label)}
        <li>
          <span class="swatch"><span class="fill" style:background={swatchBackground(item.fill)} style:opacity></span></span
          >{item.label}
        </li>
      {/each}
    </ul>
  {/if}
</section>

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

  .ramp,
  .swatch {
    background: #ffffff;
    overflow: hidden;
  }

  .fill {
    display: block;
    width: 100%;
    height: 100%;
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
