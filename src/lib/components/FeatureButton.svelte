<script lang="ts">
  // A link-styled button that selects a feature, and highlights it on the map
  // while it is hovered or focused.
  import type { Snippet } from "svelte";
  import { getApp } from "../app.svelte";

  let { id, tab, children }: { id: string; tab?: string; children: Snippet } = $props();
  const app = getApp();
</script>

<button
  type="button"
  class="link-button"
  onclick={() => app.choose(id, tab)}
  onmouseenter={() => app.hover(id)}
  onmouseleave={() => app.unhover(id)}
  onfocus={() => app.hover(id)}
  onblur={() => app.unhover(id)}>{@render children()}</button
>
