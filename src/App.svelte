<script lang="ts">
  // Loads the startup files, then shows the atlas, or an error with a retry.
  import { untrack } from "svelte";
  import Atlas from "./lib/Atlas.svelte";
  import { AppState } from "./lib/app.svelte";
  import LoadError from "./lib/components/LoadError.svelte";
  import { loadAtlas } from "./lib/data/atlas";
  import { DataLoader } from "./lib/data/loader";
  import { massGisGeocoder, type Geocoder } from "./lib/geocode";
  import { browserHistory, type HistoryPort } from "./lib/state/store.svelte";

  let {
    loader = new DataLoader(),
    history = browserHistory(),
    geocoder = massGisGeocoder(),
  }: { loader?: DataLoader; history?: HistoryPort; geocoder?: Geocoder } = $props();

  const TITLE = "Massachusetts Legislative Atlas";
  let app = $state.raw<AppState | null>(null);
  let error = $state.raw<Error | null>(null);

  function start() {
    error = null;
    loadAtlas(loader).then(
      (atlas) => {
        app = new AppState(atlas, loader, history, geocoder);
      },
      (reason: unknown) => {
        error = reason instanceof Error ? reason : new Error(String(reason));
      },
    );
  }

  untrack(start);
  $effect(() => () => app?.destroy());
</script>

{#if app}
  <Atlas {app} />
{:else}
  <main class="startup">
    <h1>{TITLE}</h1>
    {#if error}
      <LoadError {error} onretry={start} />
    {:else}
      <p role="status">Loading the atlas...</p>
    {/if}
  </main>
{/if}

<style>
  .startup {
    max-width: 40rem;
    margin: 3rem auto;
    padding: 0 1rem;
  }
</style>
