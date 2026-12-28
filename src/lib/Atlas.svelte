<script lang="ts">
  // The page once the data has loaded: the header with search, the map with
  // its controls, and the detail panel. Escape clears the selection.
  import { untrack } from "svelte";
  import { setApp, type AppState } from "./app.svelte";
  import Search from "./components/Search.svelte";
  import Sources from "./components/Sources.svelte";
  import LayerControls from "./map/LayerControls.svelte";
  import MapView from "./map/MapView.svelte";
  import Panel from "./panel/Panel.svelte";

  let { app }: { app: AppState } = $props();
  setApp(untrack(() => app));

  let sources: HTMLDialogElement;

  function onkeydown(event: KeyboardEvent) {
    if (event.key !== "Escape" || event.defaultPrevented || sources?.open) return;
    if (app.view.selected) {
      event.preventDefault();
      app.view.select(null);
    }
  }

  // The title restores the default view; modified clicks still open a new tab.
  function onTitleClick(event: MouseEvent) {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    app.resetView();
  }

  function openSources() {
    if (typeof sources.showModal === "function") sources.showModal();
    else sources.setAttribute("open", "");
  }
</script>

<svelte:window {onkeydown} />

<div class="atlas">
  <header class="top">
    <h1><a href="./" onclick={onTitleClick}>Massachusetts Legislative Atlas</a></h1>
    <Search
      index={app.searchIndex}
      onchoose={(id) => app.choose(id)}
      geocoder={app.geocoder}
      onlocate={app.locateAddress}
    />
    <button type="button" class="plain-button" onclick={openSources}>Sources</button>
  </header>
  <main class="main">
    <section class="map-area" aria-label="Map and layers">
      <LayerControls />
      <MapView />
    </section>
    <aside class="panel" aria-label="Details">
      <Panel />
    </aside>
  </main>
  <dialog bind:this={sources} aria-labelledby="sources-title">
    <Sources manifest={app.atlas.manifest} />
    <form method="dialog">
      <button type="submit" class="plain-button">Close</button>
    </form>
  </dialog>
</div>

<style>
  .atlas {
    display: grid;
    grid-template-rows: auto minmax(0, 1fr);
    height: 100vh;
    height: 100dvh;
  }

  .top {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.5rem 1rem;
    padding: 0.5rem 0.75rem;
    border-bottom: 1px solid var(--border);
    position: relative;
    z-index: 1200;
    background: var(--surface);
  }

  h1 {
    font-size: 1.1rem;
  }

  h1 a {
    color: inherit;
    text-decoration: none;
  }

  h1 a:hover,
  h1 a:focus-visible {
    text-decoration: underline;
  }

  .main {
    display: grid;
    grid-template-columns: minmax(0, 1fr) clamp(360px, 42vw, 720px);
    min-height: 0;
  }

  .map-area {
    display: flex;
    flex-direction: column;
    min-height: 0;
    min-width: 0;
  }

  .panel {
    min-height: 0;
    min-width: 0;
    overflow-y: auto;
    border-left: 1px solid var(--border);
  }

  dialog {
    max-width: min(40rem, calc(100vw - 2rem));
    border: 1px solid var(--border);
    border-radius: 8px;
    padding: 1rem 1.25rem;
  }

  dialog::backdrop {
    background: rgb(0 0 0 / 35%);
  }

  dialog form {
    margin-top: 1rem;
  }

  @media (max-width: 767.98px) {
    .atlas {
      display: block;
      height: auto;
    }

    .main {
      display: block;
    }

    .map-area {
      height: 60vh;
      min-height: 320px;
    }

    .panel {
      overflow: visible;
      border-left: none;
      border-top: 1px solid var(--border);
    }
  }
</style>
