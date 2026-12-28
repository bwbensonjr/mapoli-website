<script lang="ts">
  // Choose the base layer, the one outline overlay, which of the two is
  // shaded, and the shading.
  import { getApp } from "../app.svelte";
  import { LAYER_NAMES, LAYERS, type LayerId } from "../layers";
  import { shadingsFor, type ShadeOn, type Shading } from "../state/view";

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

  select:disabled {
    color: var(--muted);
  }

  .overlay-error {
    margin: 0;
    color: var(--danger);
  }
</style>
