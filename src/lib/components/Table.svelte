<script lang="ts" module>
  export interface Column<T> {
    id: string;
    label: string;
    /** The cell's text. */
    text: (row: T) => string;
    /** The value to sort by; null sorts last in both directions. Defaults to the text. */
    sort?: (row: T) => number | string | null;
    numeric?: boolean;
    /** Show the text as a button that chooses the row's feature. */
    choose?: boolean;
  }

  export type SortDirection = "ascending" | "descending";

  export interface SortState {
    column: string;
    direction: SortDirection;
  }

  const collator = new Intl.Collator("en", { numeric: true, sensitivity: "base" });

  export function compareValues(
    a: number | string | null,
    b: number | string | null,
    direction: SortDirection,
  ): number {
    if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1;
    const order =
      typeof a === "number" && typeof b === "number" ? a - b : collator.compare(String(a), String(b));
    return direction === "ascending" ? order : -order;
  }
</script>

<script lang="ts" generics="T">
  // A table that sorts by any column, filters by text, counts matching rows,
  // chooses a feature from a row, and reports the row under the pointer or
  // keyboard focus so the map can highlight its feature. When the table is too
  // narrow for its columns, each row is shown as a block of label and value
  // pairs, so it never scrolls sideways.
  import { untrack } from "svelte";

  let {
    caption,
    rows,
    columns,
    rowId,
    onchoose,
    onhighlight,
    onunhighlight,
    filterText,
    filterLabel = "Filter",
    noun,
    initialSort = null,
    minColumnWidth = 72,
  }: {
    caption: string;
    rows: T[];
    columns: Column<T>[];
    rowId: (row: T) => string;
    onchoose: (id: string) => void;
    onhighlight?: (id: string) => void;
    onunhighlight?: (id: string) => void;
    /** The text a row is filtered by; no filter box without it. */
    filterText?: (row: T) => string;
    filterLabel?: string;
    /** Singular and plural names for the rows. */
    noun: [string, string];
    initialSort?: SortState | null;
    minColumnWidth?: number;
  } = $props();

  let filter = $state("");
  let sort = $state<SortState | null>(untrack(() => initialSort));
  let width = $state(0);

  const query = $derived(filter.trim().toLowerCase());
  const matching = $derived(
    query && filterText ? rows.filter((row) => filterText(row).toLowerCase().includes(query)) : rows,
  );
  const visible = $derived.by(() => {
    if (!sort) return matching;
    const column = columns.find((c) => c.id === sort?.column);
    if (!column) return matching;
    const key = column.sort ?? column.text;
    const direction = sort.direction;
    return matching
      .map((row, index) => ({ row, index, value: key(row) }))
      .sort((a, b) => compareValues(a.value, b.value, direction) || a.index - b.index)
      .map((entry) => entry.row);
  });
  const stacked = $derived(width > 0 && width < minColumnWidth * columns.length);
  const countText = $derived(
    query && filterText
      ? `${matching.length} of ${rows.length} ${rows.length === 1 ? noun[0] : noun[1]} match`
      : `${rows.length} ${rows.length === 1 ? noun[0] : noun[1]}`,
  );

  function sortBy(column: Column<T>) {
    if (sort?.column === column.id) {
      sort = { column: column.id, direction: sort.direction === "ascending" ? "descending" : "ascending" };
    } else {
      sort = { column: column.id, direction: column.numeric ? "descending" : "ascending" };
    }
  }

  function ariaSort(column: Column<T>): SortDirection | undefined {
    return sort?.column === column.id ? sort.direction : undefined;
  }
</script>

<div class="table-block" bind:clientWidth={width}>
  {#if filterText}
    <label class="filter">
      <span>{filterLabel}</span>
      <input type="search" bind:value={filter} autocomplete="off" />
    </label>
  {/if}
  <p class="count" role="status">{countText}</p>
  <table class={["data-table", { stacked }]}>
    <caption>{caption}</caption>
    <thead>
      <tr>
        {#each columns as column (column.id)}
          <th scope="col" aria-sort={ariaSort(column)} class={{ numeric: column.numeric }}>
            <button type="button" class="sort" onclick={() => sortBy(column)}>
              {column.label}
              <span
                class={[
                  "indicator",
                  { ascending: ariaSort(column) === "ascending", descending: ariaSort(column) === "descending" },
                ]}
                aria-hidden="true"
              ></span>
            </button>
          </th>
        {/each}
      </tr>
    </thead>
    <tbody>
      {#each visible as row (rowId(row))}
        {const id = $derived(rowId(row))}
        <tr
          onmouseenter={() => onhighlight?.(id)}
          onmouseleave={() => onunhighlight?.(id)}
          onfocusin={() => onhighlight?.(id)}
          onfocusout={() => onunhighlight?.(id)}
        >
          {#each columns as column (column.id)}
            <td data-label={column.label} class={{ numeric: column.numeric, chooser: column.choose }}>
              {#if column.choose}
                <button type="button" class="link-button" onclick={() => onchoose(id)}>{column.text(row)}</button>
              {:else}
                {column.text(row)}
              {/if}
            </td>
          {/each}
        </tr>
      {/each}
    </tbody>
  </table>
</div>

<style>
  .table-block {
    width: 100%;
    min-width: 0;
  }

  .filter {
    display: flex;
    gap: 0.5rem;
    align-items: center;
    margin: 0.5rem 0 0.25rem;
  }

  .filter input {
    flex: 1;
    min-width: 0;
    max-width: 20rem;
    padding: 0.3rem 0.5rem;
    border: 1px solid var(--border);
    border-radius: 6px;
  }

  .count {
    color: var(--muted);
    font-size: 0.85rem;
    margin: 0.25rem 0;
  }

  table {
    border-collapse: collapse;
    width: 100%;
    font-size: 0.9rem;
  }

  caption {
    text-align: left;
    font-weight: 600;
    padding-bottom: 0.25rem;
  }

  th,
  td {
    text-align: left;
    padding: 0.3rem 0.4rem;
    border-bottom: 1px solid var(--border);
    vertical-align: top;
  }

  th {
    background: var(--surface-alt);
  }

  .numeric {
    text-align: right;
    font-variant-numeric: tabular-nums;
  }

  .sort {
    background: none;
    border: none;
    padding: 0;
    font-weight: 600;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    gap: 0.25rem;
    white-space: normal;
    text-align: inherit;
  }

  .indicator {
    display: inline-block;
    width: 0;
    height: 0;
    border-left: 4px solid transparent;
    border-right: 4px solid transparent;
    opacity: 0;
  }

  .indicator.ascending {
    border-bottom: 6px solid currentColor;
    opacity: 1;
  }

  .indicator.descending {
    border-top: 6px solid currentColor;
    opacity: 1;
  }

  tbody tr:hover {
    background: #eef4fb;
  }

  tbody tr:focus-within {
    background: #eef4fb;
  }

  .stacked thead tr {
    display: flex;
    flex-wrap: wrap;
    gap: 0.25rem 0.75rem;
    align-items: center;
  }

  .stacked thead tr::before {
    content: "Sort by";
    color: var(--muted);
    font-size: 0.85rem;
  }

  .stacked th {
    background: none;
    border: none;
    padding: 0;
    font-size: 0.85rem;
  }

  .stacked tbody tr {
    display: block;
    border: 1px solid var(--border);
    border-radius: 6px;
    margin: 0.5rem 0;
    padding: 0.4rem 0.6rem;
  }

  .stacked td {
    display: grid;
    grid-template-columns: minmax(7em, 45%) minmax(0, 1fr);
    gap: 0.5rem;
    border: none;
    padding: 0.1rem 0;
    text-align: left;
  }

  .stacked td::before {
    content: attr(data-label);
    color: var(--muted);
  }

  .stacked td.chooser {
    display: block;
    font-weight: 600;
  }

  .stacked td.chooser::before {
    content: none;
  }
</style>
