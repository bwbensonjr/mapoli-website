<script lang="ts">
  // Tabs in the ARIA tabs pattern: one tab stop for the tab list, arrow keys,
  // Home, and End move between tabs, and a tab is shown as soon as it is focused.
  import type { Snippet } from "svelte";

  interface Tab {
    id: string;
    label: string;
  }

  let {
    tabs,
    active,
    label,
    idPrefix,
    onselect,
    children,
  }: {
    tabs: Tab[];
    active: string;
    label: string;
    idPrefix: string;
    onselect: (id: string) => void;
    children: Snippet<[string]>;
  } = $props();

  let buttons: HTMLButtonElement[] = $state([]);

  function onkeydown(event: KeyboardEvent, index: number) {
    let next: number;
    if (event.key === "ArrowRight") next = (index + 1) % tabs.length;
    else if (event.key === "ArrowLeft") next = (index - 1 + tabs.length) % tabs.length;
    else if (event.key === "Home") next = 0;
    else if (event.key === "End") next = tabs.length - 1;
    else return;
    event.preventDefault();
    onselect(tabs[next].id);
    buttons[next]?.focus();
  }
</script>

<div class="tablist" role="tablist" aria-label={label}>
  {#each tabs as tab, i (tab.id)}
    <button
      bind:this={buttons[i]}
      type="button"
      role="tab"
      id="{idPrefix}-tab-{tab.id}"
      aria-selected={tab.id === active}
      aria-controls="{idPrefix}-panel"
      tabindex={tab.id === active ? 0 : -1}
      onclick={() => onselect(tab.id)}
      onkeydown={(event) => onkeydown(event, i)}>{tab.label}</button
    >
  {/each}
</div>
<div
  class="tabpanel"
  role="tabpanel"
  id="{idPrefix}-panel"
  aria-labelledby="{idPrefix}-tab-{active}"
  tabindex="0"
>
  {@render children(active)}
</div>

<style>
  .tablist {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem;
    border-bottom: 1px solid var(--border);
    margin-top: 0.75rem;
  }

  [role="tab"] {
    border: 1px solid transparent;
    border-bottom: none;
    background: none;
    padding: 0.4rem 0.7rem;
    border-radius: 6px 6px 0 0;
    cursor: pointer;
    color: var(--muted);
    margin-bottom: -1px;
  }

  [role="tab"]:hover {
    color: var(--text);
    background: var(--surface-alt);
  }

  [role="tab"][aria-selected="true"] {
    color: var(--text);
    font-weight: 600;
    background: var(--surface);
    border-color: var(--border);
  }

  .tabpanel {
    padding: 0.5rem 0;
  }

  .tabpanel:focus-visible {
    outline-offset: -2px;
  }
</style>
