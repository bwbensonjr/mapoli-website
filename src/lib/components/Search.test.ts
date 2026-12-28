import { render, screen, waitFor } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi, type Mock } from "vitest";
import { testAtlas } from "../../test/fixtures";
import { GeocodeError, type Geocoder, type LocatedAddress } from "../geocode";
import { buildIndex } from "../search";
import Search from "./Search.svelte";

const STATE_HOUSE: LocatedAddress = { address: "1 Ashburton Pl, Boston, MA 02108", lng: -71.06236, lat: 42.35928 };

interface FakeGeocoder {
  suggest: Mock<Geocoder["suggest"]>;
  find: Mock<Geocoder["find"]>;
}

function fakeGeocoder(overrides: Partial<FakeGeocoder> = {}): FakeGeocoder {
  return {
    suggest: vi.fn<Geocoder["suggest"]>(async () => [
      { label: "1 Ashburton Pl, Boston, MA 02108", magicKey: "boston" },
      { label: "1 Ashburton Pl, Cambridge, MA 02139", magicKey: "cambridge" },
    ]),
    find: vi.fn<Geocoder["find"]>(async () => STATE_HOUSE),
    ...overrides,
  };
}

function setup(geocoder: Geocoder | null = null, onlocate = vi.fn((_: LocatedAddress): string | null => null)) {
  const onchoose = vi.fn();
  render(Search, { index: buildIndex(testAtlas()), onchoose, geocoder, onlocate });
  return { onchoose, onlocate, input: screen.getByRole("combobox"), user: userEvent.setup() };
}

test("arrow keys move through results and Enter chooses", async () => {
  const { onchoose, input, user } = setup();
  expect(input).toHaveAccessibleName("Search for a city, town, district, legislator, or street address");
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

describe("addresses", () => {
  test("names never go to the geocoder", async () => {
    const geocoder = fakeGeocoder();
    const { input, user } = setup(geocoder);
    await user.type(input, "Eldridge");
    await user.type(input, "{Backspace}".repeat(8) + "1st suffolk");
    await new Promise((r) => setTimeout(r, 400));
    expect(geocoder.suggest).not.toHaveBeenCalled();
  });

  test("suggestions follow name results in their own group", async () => {
    const geocoder = fakeGeocoder();
    const { input, user } = setup(geocoder);
    await user.type(input, "1 ashburton pl");
    expect(await screen.findByText("1 Ashburton Pl, Boston, MA 02108")).toBeInTheDocument();
    expect(screen.getByText("Addresses")).toBeInTheDocument();
    const options = screen.getAllByRole("option");
    expect(options).toHaveLength(2);
    expect(options[0]).toHaveTextContent("Address");
    expect(screen.getByRole("status")).toHaveTextContent("2 results");
    // Typing pauses once: one request for the whole address, not one per key.
    expect(geocoder.suggest).toHaveBeenCalledTimes(1);
    expect(geocoder.suggest.mock.calls[0][0]).toBe("1 ashburton pl");
  });

  test("arrow keys reach an address and Enter locates it", async () => {
    const geocoder = fakeGeocoder();
    const { input, user, onlocate, onchoose } = setup(geocoder);
    await user.type(input, "1 ashburton pl");
    await screen.findByText("1 Ashburton Pl, Boston, MA 02108");
    await user.keyboard("{ArrowDown}{Enter}");
    await waitFor(() => expect(onlocate).toHaveBeenCalledWith(STATE_HOUSE));
    expect(geocoder.find).toHaveBeenCalledWith({ text: "1 Ashburton Pl, Boston, MA 02108", magicKey: "boston" });
    expect(onchoose).not.toHaveBeenCalled();
    expect(input).toHaveValue("");
  });

  test("Enter before suggestions arrive locates the typed text", async () => {
    const geocoder = fakeGeocoder({ suggest: vi.fn<Geocoder["suggest"]>(() => new Promise(() => {})) });
    const { input, user, onlocate } = setup(geocoder);
    await user.type(input, "24 beacon st boston{Enter}");
    await waitFor(() => expect(onlocate).toHaveBeenCalled());
    expect(geocoder.find).toHaveBeenCalledWith({ text: "24 beacon st boston" });
  });

  test("an unavailable geocoder is reported and names still work", async () => {
    const geocoder = fakeGeocoder({
      suggest: vi.fn<Geocoder["suggest"]>(async () => {
        throw new GeocodeError("HTTP 500");
      }),
    });
    const { input, user, onchoose } = setup(geocoder);
    await user.type(input, "10 bost");
    expect(await screen.findByText("Address search is unavailable right now.")).toBeInTheDocument();
    await user.clear(input);
    await user.type(input, "bost{Enter}");
    expect(onchoose).toHaveBeenCalledWith("city-town/boston");
  });

  test("no matching address is reported", async () => {
    const geocoder = fakeGeocoder({
      suggest: vi.fn<Geocoder["suggest"]>(async () => []),
      find: vi.fn<Geocoder["find"]>(async () => null),
    });
    const { input, user, onlocate } = setup(geocoder);
    await user.type(input, "99999 nowhere rd");
    expect(await screen.findByText("No matching Massachusetts address was found.")).toBeInTheDocument();
    await user.keyboard("{Enter}");
    await waitFor(() => expect(geocoder.find).toHaveBeenCalled());
    expect(onlocate).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("No matching Massachusetts address was found.");
  });

  test("an address outside every town keeps the search open with the reason", async () => {
    const geocoder = fakeGeocoder();
    const onlocate = vi.fn(() => "That address is not inside a Massachusetts city or town.");
    const { input, user } = setup(geocoder, onlocate);
    await user.type(input, "1 ashburton pl");
    await user.click(await screen.findByText("1 Ashburton Pl, Boston, MA 02108"));
    expect(await screen.findByRole("alert")).toHaveTextContent("not inside a Massachusetts city or town");
    expect(input).toHaveValue("1 ashburton pl");
  });
});
