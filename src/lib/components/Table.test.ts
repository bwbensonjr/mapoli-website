import { render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import type { District } from "../data/types";
import { DISTRICTS, district } from "../../test/fixtures";
import Table, { type Column } from "./Table.svelte";

const rows: District[] = [
  { ...DISTRICTS[0], pvi: { label: "D+30", value: 30.2 } },
  { ...DISTRICTS[1], pvi: { label: "D+5", value: 5.1 } },
  { ...DISTRICTS[2], pvi: { label: "R+3", value: -3.4 } },
  district("state-rep", "second-suffolk", "Second Suffolk", "2nd Suffolk", 2, "Daniel Ryan"),
];
rows[3].pvi = { label: "D+12", value: 12 };

const columns: Column<District>[] = [
  { id: "district", label: "District", text: (d) => d.short_name, sort: (d) => d.number, choose: true },
  { id: "incumbent", label: "Incumbent", text: (d) => d.incumbent.name },
  { id: "pvi", label: "PVI", text: (d) => d.pvi.label, sort: (d) => d.pvi.value, numeric: true },
];

function setup() {
  const onchoose = vi.fn();
  const onhighlight = vi.fn();
  const onunhighlight = vi.fn();
  render(Table<District>, {
    caption: "Districts",
    rows,
    columns,
    rowId: (d: District) => d.id,
    onchoose,
    onhighlight,
    onunhighlight,
    filterText: (d: District) => `${d.name} ${d.incumbent.name}`,
    filterLabel: "Filter districts",
    noun: ["district", "districts"],
  });
  const names = () =>
    screen
      .getAllByRole("row")
      .slice(1)
      .map((row) => within(row).getAllByRole("cell")[0].textContent?.trim());
  return { onchoose, onhighlight, onunhighlight, names, user: userEvent.setup() };
}

describe("Table", () => {
  test("sorts by a column in either direction", async () => {
    const { names, user } = setup();
    expect(names()).toEqual(["1st Suffolk", "10th Suffolk", "21st Middlesex", "2nd Suffolk"]);
    const pvi = screen.getByRole("button", { name: "PVI" });
    await user.click(pvi);
    expect(pvi.closest("th")).toHaveAttribute("aria-sort", "descending");
    expect(names()).toEqual(["1st Suffolk", "2nd Suffolk", "10th Suffolk", "21st Middlesex"]);
    await user.click(pvi);
    expect(pvi.closest("th")).toHaveAttribute("aria-sort", "ascending");
    expect(names()).toEqual(["21st Middlesex", "10th Suffolk", "2nd Suffolk", "1st Suffolk"]);
    await user.click(screen.getByRole("button", { name: "District" }));
    expect(names()).toEqual(["1st Suffolk", "2nd Suffolk", "10th Suffolk", "21st Middlesex"]);
  });

  test("filters by text and counts the matching rows", async () => {
    const { names, user } = setup();
    expect(screen.getByRole("status")).toHaveTextContent("4 districts");
    await user.type(screen.getByRole("searchbox", { name: "Filter districts" }), "suffolk");
    expect(names()).toEqual(["1st Suffolk", "10th Suffolk", "2nd Suffolk"]);
    expect(screen.getByRole("status")).toHaveTextContent("3 of 4 districts match");
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "gordon");
    expect(names()).toEqual(["21st Middlesex"]);
  });

  test("chooses a row from the keyboard and reports the focused row", async () => {
    const { onchoose, onhighlight, onunhighlight, user } = setup();
    screen.getByRole("button", { name: "10th Suffolk" }).focus();
    expect(onhighlight).toHaveBeenLastCalledWith("state-rep/tenth-suffolk");
    await user.keyboard("{Enter}");
    expect(onchoose).toHaveBeenCalledWith("state-rep/tenth-suffolk");
    await user.tab();
    expect(onunhighlight).toHaveBeenCalledWith("state-rep/tenth-suffolk");
    expect(onhighlight).toHaveBeenLastCalledWith("state-rep/twenty-first-middlesex");
  });
});
