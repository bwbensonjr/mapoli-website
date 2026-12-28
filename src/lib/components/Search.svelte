<script lang="ts">
  // Name and address search as a combobox: arrow keys move through the
  // results, Enter chooses, Escape closes, and the number of results is
  // announced. Choosing a name result selects the feature without changing
  // the base layer. When the query looks like a street address, suggestions
  // from the geocoder follow the name results in an "Addresses" group.
  import { untrack } from "svelte";
  import {
    looksLikeAddress,
    type AddressQuery,
    type AddressSuggestion,
    type Geocoder,
    type LocatedAddress,
  } from "../geocode";
  import type { SearchIndex, SearchResult } from "../search";
  import { search } from "../search";

  /** How long typing must pause before address suggestions are requested. */
  const DEBOUNCE_MS = 300;

  let {
    index,
    onchoose,
    geocoder = null,
    onlocate = () => null,
  }: {
    index: SearchIndex;
    onchoose: (id: string) => void;
    geocoder?: Geocoder | null;
    /** Pin a located address; returns a message when it cannot be pinned. */
    onlocate?: (found: LocatedAddress) => string | null;
  } = $props();

  type Option = { kind: "name"; result: SearchResult } | { kind: "address"; suggestion: AddressSuggestion };
  type AddressStatus = "idle" | "loading" | "ready" | "error";

  let query = $state("");
  let open = $state(false);
  let active = $state(-1);
  let addresses = $state.raw<AddressSuggestion[]>([]);
  let addressStatus = $state<AddressStatus>("idle");
  /** A message about locating, such as no match; cleared by typing. */
  let message = $state<string | null>(null);
  let locating = $state(false);

  const trimmed = $derived(query.trim());
  const results = $derived(trimmed ? search(index, trimmed) : []);
  const addressQuery = $derived(geocoder && looksLikeAddress(trimmed) ? trimmed : null);
  const options: Option[] = $derived([
    ...results.map((result): Option => ({ kind: "name", result })),
    ...(addressQuery && addressStatus === "ready"
      ? addresses.map((suggestion): Option => ({ kind: "address", suggestion }))
      : []),
  ]);
  const expanded = $derived(open && trimmed !== "");
  const status = $derived.by(() => {
    if (!expanded) return "";
    if (message) return message;
    if (locating) return "Locating the address";
    const count =
      options.length === 0 && !addressQuery
        ? "No matches"
        : `${options.length} result${options.length === 1 ? "" : "s"}`;
    if (addressQuery && addressStatus === "loading") return `${count}, searching addresses`;
    return count;
  });

  // Ask for address suggestions once typing pauses, dropping stale requests.
  $effect(() => {
    const q = addressQuery;
    const coder = untrack(() => geocoder);
    if (!q || !coder) {
      addresses = [];
      addressStatus = "idle";
      return;
    }
    addressStatus = "loading";
    const controller = new AbortController();
    const timer = setTimeout(() => {
      coder.suggest(q, controller.signal).then(
        (list) => {
          if (controller.signal.aborted) return;
          addresses = list;
          addressStatus = "ready";
          if (active >= results.length) active = -1;
        },
        () => {
          if (controller.signal.aborted) return;
          addresses = [];
          addressStatus = "error";
        },
      );
    }, DEBOUNCE_MS);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  });

  function close() {
    query = "";
    open = false;
    active = -1;
    message = null;
  }

  function choose(option: Option) {
    if (option.kind === "name") {
      onchoose(option.result.entry.id);
      close();
    } else {
      locate({ text: option.suggestion.label, magicKey: option.suggestion.magicKey });
    }
  }

  async function locate(request: AddressQuery) {
    if (!geocoder || locating) return;
    locating = true;
    message = null;
    let found: LocatedAddress | null;
    try {
      found = await geocoder.find(request);
    } catch {
      locating = false;
      message = "Address search is unavailable right now.";
      return;
    }
    locating = false;
    if (!found) {
      message = "No matching Massachusetts address was found.";
      return;
    }
    const problem = onlocate(found);
    if (problem) message = problem;
    else close();
  }

  function onkeydown(event: KeyboardEvent) {
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      open = true;
      if (!options.length) return;
      const step = event.key === "ArrowDown" ? 1 : -1;
      active = active < 0 && step < 0 ? options.length - 1 : (active + step + options.length) % options.length;
      // Keep the highlighted option visible in a long, scrolling list.
      document.getElementById(`atlas-search-option-${active}`)?.scrollIntoView?.({ block: "nearest" });
    } else if (event.key === "Enter") {
      if (!expanded) return;
      if (active >= 0 && options[active]) {
        event.preventDefault();
        choose(options[active]);
      } else if (results.length) {
        event.preventDefault();
        choose({ kind: "name", result: results[0] });
      } else if (addressQuery) {
        event.preventDefault();
        locate({ text: addressQuery });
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
  <label for="atlas-search" class="visually-hidden">
    Search for a city, town, district, legislator, or street address
  </label>
  <input
    id="atlas-search"
    type="text"
    role="combobox"
    aria-expanded={expanded}
    aria-controls="atlas-search-results"
    aria-autocomplete="list"
    aria-activedescendant={expanded && active >= 0 ? `atlas-search-option-${active}` : undefined}
    placeholder="Search towns, districts, legislators, addresses"
    autocomplete="off"
    spellcheck="false"
    bind:value={query}
    oninput={() => {
      open = true;
      active = -1;
      message = null;
    }}
    onfocus={() => (open = true)}
    onblur={() => (open = false)}
    {onkeydown}
  />
  <div class="popup" hidden={!expanded}>
    <ul id="atlas-search-results" role="listbox" aria-label="Search results" hidden={!options.length}>
      {#each options as option, i (option.kind === "name" ? `${option.result.entry.kind}:${option.result.entry.id}:${option.result.entry.label}` : `address:${option.suggestion.label}`)}
        {#if option.kind === "address" && (i === 0 || options[i - 1].kind === "name")}
          <li role="presentation" class="group">Addresses</li>
        {/if}
        <li
          id="atlas-search-option-{i}"
          role="option"
          tabindex="-1"
          aria-selected={i === active}
          class={{ active: i === active }}
          onmousedown={(event) => {
            event.preventDefault();
            choose(option);
          }}
          onmouseenter={() => (active = i)}
        >
          {#if option.kind === "name"}
            <span class="label">{option.result.entry.label}</span>
            <span class="detail">{option.result.entry.detail}</span>
          {:else}
            <span class="label">{option.suggestion.label}</span>
            <span class="detail">Address</span>
          {/if}
        </li>
      {/each}
    </ul>
    {#if !results.length && !addressQuery}
      <p class="empty">No matches for "{trimmed}".</p>
    {/if}
    {#if addressQuery}
      {#if message}
        <p class="note" role="alert">{message}</p>
      {:else if locating}
        <p class="note">Locating the address...</p>
      {:else if addressStatus === "loading"}
        <p class="note">Searching addresses...</p>
      {:else if addressStatus === "error"}
        <p class="note">Address search is unavailable right now.</p>
      {:else if addressStatus === "ready" && !addresses.length}
        <p class="note">No matching Massachusetts address was found.</p>
      {/if}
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

  li.group {
    cursor: default;
    margin-top: 0.25rem;
    padding-top: 0.4rem;
    border-top: 1px solid var(--border);
    color: var(--muted);
    font-size: 0.8rem;
    font-weight: 600;
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  li.group:first-child {
    margin-top: 0;
    border-top: none;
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

  .empty,
  .note {
    margin: 0;
    padding: 0.5rem 0.7rem;
    color: var(--muted);
  }
</style>
