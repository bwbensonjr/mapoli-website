<script lang="ts">
  // Name search as a combobox: arrow keys move through the results, Enter
  // chooses, Escape closes, and the number of results is announced. Choosing a
  // result selects the feature without changing the base layer.
  import type { SearchIndex, SearchResult } from "../search";
  import { search } from "../search";

  let {
    index,
    onchoose,
  }: {
    index: SearchIndex;
    onchoose: (id: string) => void;
  } = $props();

  let query = $state("");
  let open = $state(false);
  let active = $state(-1);

  const trimmed = $derived(query.trim());
  const results = $derived(trimmed ? search(index, trimmed) : []);
  const expanded = $derived(open && trimmed !== "");
  const status = $derived(
    !expanded ? "" : results.length === 0 ? "No matches" : `${results.length} result${results.length === 1 ? "" : "s"}`,
  );

  function choose(result: SearchResult) {
    onchoose(result.entry.id);
    query = "";
    open = false;
    active = -1;
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open = true;
      if (!results.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      active = active < 0 && step < 0 ? results.length - 1 : (active + step + results.length) % results.length;
      // Keep the highlighted option visible in a long, scrolling list.
      document.getElementById(`atlas-search-option-${active}`)?.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "Enter") {
      if (expanded && results.length) {
        event.preventDefault();
        choose(results[Math.max(active, 0)]);
      }
    } else if (event.key === "Escape") {
      if (expanded || query) {
        event.preventDefault();
        event.stopPropagation();
        if (expanded) open = false;
        else query = "";
        active = -1;
      }
    }
  }
</script>

<div class="search">
  <label for="atlas-search" class="visually-hidden">Search for a city, town, district, or legislator</label>
  <input
    id="atlas-search"
    type="text"
    role="combobox"
    aria-expanded={expanded}
    aria-controls="atlas-search-results"
    aria-autocomplete="list"
    aria-activedescendant={expanded && active >= 0 ? `atlas-search-option-${active}` : undefined}
    placeholder="Search towns, districts, legislators"
    autocomplete="off"
    spellcheck="false"
    bind:value={query}
    oninput={() => {
      open = true;
      active = -1;
    }}
    onfocus={() => (open = true)}
    onblur={() => (open = false)}
    {onkeydown}
  />
  <div class="popup" hidden={!expanded}>
    <ul id="atlas-search-results" role="listbox" aria-label="Search results" hidden={!results.length}>
      {#each results as result, i (`${result.entry.kind}:${result.entry.id}:${result.entry.label}`)}
        <li
          id="atlas-search-option-{i}"
          role="option"
          tabindex="-1"
          aria-selected={i === active}
          class={{ active: i === active }}
          onmousedown={(event) => {
            event.preventDefault();
            choose(result);
          }}
          onmouseenter={() => (active = i)}
        >
          <span class="label">{result.entry.label}</span>
          <span class="detail">{result.entry.detail}</span>
        </li>
      {/each}
    </ul>
    {#if !results.length}
      <p class="empty">No matches for "{trimmed}".</p>
    {/if}
  </div>
  <div class="visually-hidden" role="status" aria-live="polite">{status}</div>
</div>

<style>
  .search {
    position: relative;
    flex: 1;
    min-width: 12rem;
    max-width: 28rem;
  }

  input {
    width: 100%;
    padding: 0.4rem 0.6rem;
    border: 1px solid var(--border);
    border-radius: 6px;
    background: var(--surface);
  }

  .popup {
    position: absolute;
    top: calc(100% + 0.25rem);
    left: 0;
    right: 0;
    z-index: 2000;
    background: var(--surface);
    border: 1px solid var(--border);
    border-radius: 6px;
    box-shadow: 0 6px 16px rgb(0 0 0 / 18%);
    max-height: min(24rem, 70vh);
    overflow-y: auto;
  }

  .popup[hidden],
  ul[hidden] {
    display: none;
  }

  ul {
    list-style: none;
    margin: 0;
    padding: 0.25rem 0;
  }

  li {
    display: flex;
    flex-direction: column;
    padding: 0.35rem 0.7rem;
    cursor: pointer;
  }

  li.active {
    background: #e7f0fb;
  }

  .label {
    font-weight: 600;
  }

  .detail {
    color: var(--muted);
    font-size: 0.85rem;
  }

  .empty {
    margin: 0;
    padding: 0.5rem 0.7rem;
    color: var(--muted);
  }
</style>
