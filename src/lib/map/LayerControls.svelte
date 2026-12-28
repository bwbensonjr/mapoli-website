<script lang="ts">
  // Choose the base layer, the one outline overlay, which of the two is
  // shaded, which carries the labels, the shading, and the fill opacity.
  import { getApp } from "../app.svelte";
  import { LAYER_NAMES, LAYERS, type LayerId } from "../layers";
  import { fillOpacity } from "../shading";
  import {
    OPACITY_MAX,
    OPACITY_MIN,
    OPACITY_STEP,
    shadingsFor,
    type LabelsOn,
    type ShadeOn,
    type Shading,
  } from "../state/view";

  const app = getApp();
  const SHADING_NAMES: Record<Shading, string> = {
    pvi: "PVI",
    party: "Incumbent's party",
    colors: "Map colors",
  };
  const shadings = $derived(shadingsFor(app.view.shadedLayer));
  const overlayChoices = $derived(LAYERS.filter((l) => l !== app.view.base));
  const shadeValue = $derived<ShadeOn>(
    app.view.overlay !== null && app.view.shadedLayer === app.view.overlay ? "overlay" : "base",
  );
  // The slider shows the opacity as drawn: the user's setting, or the shading's default.
  const opacityValue = $derived(
    app.view.opacity ?? Math.round(fillOpacity(app.view.effectiveShading) * 100),
  );
</script>

<div class="layer-controls">
  <label>
    <span>Base layer</span>
    <select
      value={app.view.base}
      onchange={(event) => app.view.setBase(event.currentTarget.value as LayerId)}
    >
      {#each LAYERS as layer (layer)}
        <option value={layer}>{LAYER_NAMES[layer]}</option>
      {/each}
    </select>
  </label>
  <label>
    <span>Overlay</span>
    <select
      value={app.view.overlay ?? ""}
      onchange={(event) => app.view.setOverlay((event.currentTarget.value || null) as LayerId | null)}
    >
      <option value="">None</option>
      {#each overlayChoices as layer (layer)}
        <option value={layer}>{LAYER_NAMES[layer]}</option>
      {/each}
    </select>
  </label>
  <label>
    <span>Shade</span>
    <select
      value={shadeValue}
      disabled={app.view.overlay === null}
      onchange={(event) => app.view.setShadeOn(event.currentTarget.value as ShadeOn)}
    >
      <option value="base">{LAYER_NAMES[app.view.base]} (base)</option>
      {#if app.view.overlay !== null}
        <option value="overlay">{LAYER_NAMES[app.view.overlay]} (overlay)</option>
      {/if}
    </select>
  </label>
  <label>
    <span>Labels</span>
    <select
      value={app.view.labelsOn}
      disabled={app.view.overlay === null}
      onchange={(event) => app.view.setLabelsOn(event.currentTarget.value as LabelsOn)}
    >
      <option value="shaded">Shaded layer</option>
      <option value="base">{LAYER_NAMES[app.view.base]} (base)</option>
      {#if app.view.overlay !== null}
        <option value="overlay">{LAYER_NAMES[app.view.overlay]} (overlay)</option>
      {/if}
    </select>
  </label>
  <label>
    <span>Shading</span>
    <select
      value={app.view.effectiveShading}
      onchange={(event) => app.view.setShading(event.currentTarget.value as Shading)}
    >
      {#each shadings as shading (shading)}
        <option value={shading}>{SHADING_NAMES[shading]}</option>
      {/each}
    </select>
  </label>
  <label>
    <span>Fill opacity</span>
    <input
      type="range"
      min={OPACITY_MIN}
      max={OPACITY_MAX}
      step={OPACITY_STEP}
      value={opacityValue}
      aria-valuetext={`${opacityValue}%`}
      oninput={(event) => app.view.setOpacity(Number(event.currentTarget.value))}
    />
    <span class="opacity-value" aria-hidden="true">{opacityValue}%</span>
  </label>
  {#if app.view.overlayError !== null}
    <p class="overlay-error" role="alert">Overlay "{app.view.overlayError}" was not recognized.</p>
  {/if}
</div>

<style>
  .layer-controls {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem 1rem;
    align-items: center;
    padding: 0.4rem 0.75rem;
    border-bottom: 1px solid var(--border);
    background: var(--surface);
    position: relative;
    z-index: 1100;
    font-size: 0.9rem;
  }

  label {
    display: flex;
    gap: 0.4rem;
    align-items: center;
  }

  .layer-controls > label > span {
    color: var(--muted);
  }

  select {
    padding: 0.2rem 0.3rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--surface);
    max-width: 12rem;
  }

  input[type="range"] {
    width: 6rem;
  }

  .opacity-value {
    min-width: 2.5rem;
    font-variant-numeric: tabular-nums;
  }

  select:disabled {
    color: var(--muted);
  }

  .overlay-error {
    margin: 0;
    color: var(--danger);
  }
</style>
