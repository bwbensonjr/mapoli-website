<script lang="ts">
  // Choose the base layer, its shading, and the outline overlays.
  import { getApp } from "../app.svelte";
  import { LAYER_NAMES, LAYERS, type LayerId } from "../layers";
  import { shadingsFor, type Shading } from "../state/view";

  const app = getApp();
  const SHADING_NAMES: Record<Shading, string> = {
    pvi: "PVI",
    party: "Incumbent's party",
    colors: "Map colors",
  };
  const shadings = $derived(shadingsFor(app.view.base));
  let overlayMenu: HTMLDetailsElement;
  let overlayList: HTMLFieldSetElement;
  const EDGE = 8;

  $effect(() => {
    const menu = overlayMenu;
    menu.addEventListener("keydown", onOverlayKeydown);
    menu.addEventListener("toggle", onOverlayToggle);
    document.addEventListener("pointerdown", onDocumentPointerdown);
    return () => {
      menu.removeEventListener("keydown", onOverlayKeydown);
      menu.removeEventListener("toggle", onOverlayToggle);
      document.removeEventListener("pointerdown", onDocumentPointerdown);
    };
  });

  function onOverlayKeydown(event: KeyboardEvent) {
    if (event.key === "Escape" && overlayMenu.open) {
      event.preventDefault();
      overlayMenu.open = false;
      overlayMenu.querySelector("summary")?.focus();
    }
  }

  // A click anywhere outside the open menu closes it, as a menu would.
  function onDocumentPointerdown(event: PointerEvent) {
    if (overlayMenu.open && !overlayMenu.contains(event.target as Node)) overlayMenu.open = false;
  }

  // On a narrow screen the menu can start too far right to fit, so shift it
  // left by the overflow, never past the left edge.
  function onOverlayToggle() {
    if (!overlayMenu.open) return;
    overlayList.style.left = "0px";
    const rect = overlayList.getBoundingClientRect();
    const overflow = rect.right - (document.documentElement.clientWidth - EDGE);
    if (overflow > 0) overlayList.style.left = `${-Math.min(overflow, rect.left - EDGE)}px`;
  }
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
    <span>Shading</span>
    <select
      value={app.view.shading}
      onchange={(event) => app.view.setShading(event.currentTarget.value as Shading)}
    >
      {#each shadings as shading (shading)}
        <option value={shading}>{SHADING_NAMES[shading]}</option>
      {/each}
    </select>
  </label>
  <details class="overlays" bind:this={overlayMenu}>
    <summary>Overlays ({app.view.overlays.length})</summary>
    <fieldset bind:this={overlayList}>
      <legend class="visually-hidden">Overlay outlines</legend>
      {#each LAYERS as layer (layer)}
        {const isBase = $derived(layer === app.view.base)}
        <label class={{ disabled: isBase }}>
          <input
            type="checkbox"
            checked={app.view.overlays.includes(layer)}
            disabled={isBase}
            onchange={(event) => app.view.setOverlay(layer, event.currentTarget.checked)}
          />
          <span>{LAYER_NAMES[layer]}{#if isBase}&nbsp;<span class="muted">(base layer)</span>{/if}</span>
        </label>
      {/each}
    </fieldset>
  </details>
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

  .overlays {
    position: relative;
  }

  summary {
    cursor: pointer;
    border: 1px solid var(--border);
    border-radius: 6px;
    padding: 0.2rem 0.6rem;
    list-style-position: inside;
  }

  fieldset {
    position: absolute;
    top: calc(100% + 0.25rem);
    left: 0;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 4px 12px rgb(0 0 0 / 15%);
    padding: 0.5rem 0.75rem;
    margin: 0;
    min-width: 15rem;
    max-width: calc(100vw - 1rem);
    box-sizing: border-box;
    display: grid;
    gap: 0.3rem;
  }

  .disabled {
    color: var(--muted);
  }
</style>
