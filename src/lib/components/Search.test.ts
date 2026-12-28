import { render, screen } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { expect, test, vi } from "vitest";
import { testAtlas } from "../../test/fixtures";
import { buildIndex } from "../search";
import Search from "./Search.svelte";

function setup() {
  const onchoose = vi.fn();
  render(Search, { index: buildIndex(testAtlas()), onchoose });
  return { onchoose, input: screen.getByRole("combobox"), user: userEvent.setup() };
}

test("arrow keys move through results and Enter chooses", async () => {
  const { onchoose, input, user } = setup();
  expect(input).toHaveAccessibleName("Search for a city, town, district, or legislator");
  await user.type(input, "1st suffolk");
  expect(input).toHaveAttribute("aria-expanded", "true");
  const options = screen.getAllByRole("option");
  expect(options[0]).toHaveTextContent("1st Suffolk");
  expect(options[0]).toHaveTextContent("State Representative district, Adrian Madaro (D-Boston)");
  expect(screen.getByRole("status")).toHaveTextContent(`${options.length} results`);

  await user.keyboard("{ArrowDown}{ArrowDown}");
  expect(input).toHaveAttribute("aria-activedescendant", "atlas-search-option-1");
  expect(options[1]).toHaveAttribute("aria-selected", "true");
  await user.keyboard("{ArrowUp}");
  expect(input).toHaveAttribute("aria-activedescendant", "atlas-search-option-0");
  await user.keyboard("{Enter}");
  expect(onchoose).toHaveBeenCalledWith("state-rep/first-suffolk");
  expect(input).toHaveValue("");
  expect(input).toHaveAttribute("aria-expanded", "false");
});

test("Escape closes the results, then clears the text", async () => {
  const { input, user } = setup();
  await user.type(input, "bost");
  expect(screen.getAllByRole("option")[0]).toHaveTextContent("Boston");
  const outer = vi.fn();
  window.addEventListener("keydown", outer);
  await user.keyboard("{Escape}");
  expect(input).toHaveAttribute("aria-expanded", "false");
  expect(input).toHaveValue("bost");
  await user.keyboard("{Escape}");
  expect(input).toHaveValue("");
  expect(outer).not.toHaveBeenCalled();
  window.removeEventListener("keydown", outer);
});

test("text with no match says so", async () => {
  const { input, user } = setup();
  await user.type(input, "zzzz");
  expect(screen.queryAllByRole("option")).toHaveLength(0);
  expect(screen.getByText('No matches for "zzzz".')).toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("No matches");
});

test("arrow keys keep the active option in view and Enter chooses a containing district", async () => {
  const { onchoose, input, user } = setup();
  const scrolled: string[] = [];
  const original = Element.prototype.scrollIntoView;
  Element.prototype.scrollIntoView = function (this: Element) {
    scrolled.push(this.id);
  };
  try {
    await user.type(input, "watertown");
    const options = screen.getAllByRole("option");
    expect(options.map((o) => o.querySelector(".label")?.textContent)).toEqual([
      "Watertown",
      "21st Middlesex",
      "1st Middlesex",
    ]);
    expect(options[2]).toHaveTextContent("State Senate, Edward Kennedy (D-Boston), all of Watertown");
    await user.keyboard("{ArrowDown}{ArrowDown}{ArrowDown}");
    expect(scrolled.at(-1)).toBe("atlas-search-option-2");
    await user.keyboard("{Enter}");
    expect(onchoose).toHaveBeenCalledWith("state-senate/first-middlesex");
  } finally {
    Element.prototype.scrollIntoView = original;
  }
});
