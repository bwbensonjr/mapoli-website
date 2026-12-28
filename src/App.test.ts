import { fireEvent, render, screen, within } from "@testing-library/svelte";
import userEvent from "@testing-library/user-event";
import { describe, expect, test, vi } from "vitest";
import App from "./App.svelte";
import { DataLoader } from "./lib/data/loader";
import type { Geocoder } from "./lib/geocode";
import {
  BOSTON_BOXES,
  BOSTON_PRECINCT_BOXES,
  boxTopology,
  districtsFile,
  election,
  EMPTY_TOPOLOGY,
  FakeHistory,
  MANIFEST,
  municipalitiesFile,
  OVERLAPS,
  precinct,
  precinctsFile,
} from "./test/fixtures";

// Leaflet needs a real canvas; the map is checked in the browser instead.
vi.mock("./lib/map/MapView.svelte", async () => ({ default: (await import("./test/Empty.svelte")).default }));

const BASE = "https://atlas.test/mapoli-website/";

function dataFiles(): Record<string, unknown> {
  return {
    "manifest.json": MANIFEST,
    "boundaries.topojson": EMPTY_TOPOLOGY,
    "districts.json": districtsFile(),
    "municipalities.json": municipalitiesFile(),
    "overlaps.json": { census_year: 2024, pairs: OVERLAPS, schema_version: 1 },
    "precincts.json": precinctsFile([
      precinct("boston", "Boston", "6", "9"),
      precinct("boston", "Boston", "6", "10"),
    ]),
    "elections/state-rep.json": {
      current_boundaries_since: "2022-11-08",
      office: "state-rep",
      schema_version: 1,
      districts: {
        "state-rep/tenth-suffolk": [
          election({ date: "2024-11-05", gop: null }),
          election({ date: "1994-11-08", current_boundaries: false }),
        ],
      },
    },
  };
}

/** A geocoder that finds nothing, so no test reaches the real service. */
const NO_GEOCODER: Geocoder = { suggest: async () => [], find: async () => null };

function setup(
  hash = "",
  failing = new Set<string>(),
  options: { geocoder?: Geocoder; data?: Record<string, unknown> } = {},
) {
  const data = { ...dataFiles(), ...options.data };
  const fetcher = vi.fn(async (url: string) => {
    const path = url.slice(`${BASE}data/`.length);
    if (failing.has(path) || !(path in data)) return new Response("unavailable", { status: 503 });
    return new Response(JSON.stringify(data[path]));
  });
  const history = new FakeHistory(hash);
  render(App, { loader: new DataLoader(BASE, fetcher), history, geocoder: options.geocoder ?? NO_GEOCODER });
  const fetched = () => fetcher.mock.calls.map(([url]) => url.slice(`${BASE}data/`.length));
  return { history, fetched, failing, user: userEvent.setup() };
}

const tableRows = (name: string) => within(screen.getByRole("table", { name })).getAllByRole("row").slice(1);

describe("the atlas", () => {
  test("first visit: the State Representative table, from the startup files only", async () => {
    const { fetched } = setup();
    expect(screen.getByRole("status")).toHaveTextContent("Loading the atlas");
    await screen.findByRole("heading", { name: "State Representative districts" });
    expect(tableRows("State Representative districts, incumbents, and PVI")).toHaveLength(5);
    expect(fetched().sort()).toEqual([
      "boundaries.topojson",
      "districts.json",
      "manifest.json",
      "municipalities.json",
      "overlaps.json",
    ]);
  });

  test("choosing a row selects the district, adds history, and Escape clears it", async () => {
    const { history, user } = setup();
    await user.click(await screen.findByRole("button", { name: "10th Suffolk" }));
    expect(screen.getByRole("heading", { level: 2, name: "10th Suffolk" })).toHaveFocus();
    expect(history.hash()).toBe("#/state-rep/tenth-suffolk");
    expect(history.pushes).toBe(1);
    const overview = screen.getByRole("tabpanel");
    expect(overview).toHaveTextContent("Tenth Suffolk");
    expect(overview).toHaveTextContent("William MacGregor (D-Boston)");
    expect(overview).toHaveTextContent("D+20");

    await user.keyboard("{Escape}");
    expect(screen.getByRole("heading", { name: "State Representative districts" })).toBeInTheDocument();
    expect(history.hash()).toBe("");
  });

  test("Close clears the selection and moves the focus to the overview heading", async () => {
    const { history, user } = setup("#/state-rep/tenth-suffolk");
    await screen.findByRole("heading", { level: 2, name: "10th Suffolk" });
    await user.click(screen.getByRole("button", { name: "Close details" }));
    expect(history.hash()).toBe("");
    expect(screen.getByRole("heading", { level: 2, name: "State Representative districts" })).toHaveFocus();
  });

  test("Back returns to the previous selection with its tab", async () => {
    const { history, user } = setup();
    const search = await screen.findByRole("combobox", { name: /^Search/ });
    await user.type(search, "boston{Enter}");
    await user.click(screen.getByRole("tab", { name: "Voting" }));
    await user.type(search, "macgregor{Enter}");
    expect(screen.getByRole("heading", { level: 2, name: "10th Suffolk" })).toBeInTheDocument();
    history.back();
    expect(await screen.findByRole("heading", { level: 2, name: "Boston" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Voting" })).toHaveAttribute("aria-selected", "true");
    expect(history.hash()).toBe("#/city-town/boston?tab=voting");
  });

  test("the page title restores the default view, and Back undoes it", async () => {
    const start = "#/state-senate/first-middlesex?base=state-senate&overlay=precinct&opacity=70";
    const { history, user } = setup(start);
    await screen.findByRole("heading", { level: 2, name: "1st Middlesex" });
    const title = screen.getByRole("link", { name: "Massachusetts Legislative Atlas" });
    expect(title).toHaveAttribute("href", "./");
    await user.click(title);
    expect(history.hash()).toBe("");
    expect(history.pushes).toBe(1);
    expect(await screen.findByRole("heading", { level: 2, name: "State Representative districts" })).toBeInTheDocument();
    expect(screen.getByRole("combobox", { name: "Overlay" })).toHaveDisplayValue("None");
    history.back();
    expect(await screen.findByRole("heading", { level: 2, name: "1st Middlesex" })).toBeInTheDocument();
    expect(history.hash()).toBe(start);
  });

  test("the page title adds no entry at the default view, and a modified click is left to the browser", async () => {
    const { history, user } = setup();
    await screen.findByRole("heading", { level: 2, name: "State Representative districts" });
    const title = screen.getByRole("link", { name: "Massachusetts Legislative Atlas" });
    await user.click(title);
    expect(history.pushes).toBe(0);
    await user.type(screen.getByRole("combobox", { name: /^Search/ }), "boston{Enter}");
    const event = new MouseEvent("click", { bubbles: true, cancelable: true, ctrlKey: true });
    title.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(false);
    expect(history.hash()).toBe("#/city-town/boston");
  });

  test("the Overview's elections load on demand and offer a retry when they fail", async () => {
    const { failing, fetched, user } = setup("#/state-rep/tenth-suffolk", new Set(["elections/state-rep.json"]));
    expect(await screen.findByRole("heading", { name: "Elections" })).toBeInTheDocument();
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Could not load the State Representative election history (data/elections/state-rep.json): HTTP 503.",
    );
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
    failing.clear();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    const current = await screen.findByRole("table", { name: /current boundaries/ });
    expect(within(current).getAllByRole("row")).toHaveLength(2);
    expect(screen.getByText(/Elections before Nov 8, 2022 were held under earlier boundaries/)).toBeInTheDocument();
    expect(screen.getByRole("table", { name: /earlier boundaries/ })).toHaveTextContent("Nov 8, 1994");
    expect(fetched().filter((f) => f === "elections/state-rep.json")).toHaveLength(2);
  });

  test("an unknown feature in a URL is reported and the rest of the view applies", async () => {
    setup("#/state-rep/nowhere?base=city-town");
    expect(await screen.findByRole("alert")).toHaveTextContent('No feature named "state-rep/nowhere" was found.');
    expect(screen.getByRole("heading", { name: "Cities and towns" })).toBeInTheDocument();
  });

  test("first visit: no overlay, and the Shade control is disabled", async () => {
    setup();
    const overlay = await screen.findByRole("combobox", { name: "Overlay" });
    expect(overlay).toHaveValue("");
    expect(within(overlay).getByRole("option", { selected: true })).toHaveTextContent("None");
    expect(within(overlay).queryByRole("option", { name: "State Representative" })).toBeNull();
    expect(screen.getByRole("combobox", { name: "Shade" })).toBeDisabled();
    expect(screen.getByRole("combobox", { name: "Shading" })).toHaveValue("colors");
  });

  test("choosing an overlay enables Shade and is written to the URL", async () => {
    const { history, user } = setup();
    await user.selectOptions(await screen.findByRole("combobox", { name: "Overlay" }), "city-town");
    const shade = screen.getByRole("combobox", { name: "Shade" });
    expect(shade).toBeEnabled();
    expect(history.hash()).toBe("#/?overlay=city-town");
    await user.selectOptions(shade, "overlay");
    expect(history.hash()).toBe("#/?overlay=city-town&shade-on=overlay");
    expect(within(screen.getByRole("combobox", { name: "Shading" })).queryByRole("option", { name: "Incumbent's party" })).toBeNull();
  });

  test("selecting a district shades the overlay until the selection is cleared", async () => {
    const { history, user } = setup("#/?overlay=city-town");
    const shade = await screen.findByRole("combobox", { name: "Shade" });
    expect(shade).toHaveValue("base");
    await user.click(await screen.findByRole("button", { name: "10th Suffolk" }));
    expect(shade).toHaveValue("overlay");
    expect(history.hash()).toBe("#/state-rep/tenth-suffolk?overlay=city-town");
    await user.keyboard("{Escape}");
    expect(shade).toHaveValue("base");
  });

  test("the Labels control is disabled until there is an overlay", async () => {
    const { history, user } = setup();
    const labels = await screen.findByRole("combobox", { name: "Labels" });
    expect(labels).toBeDisabled();
    expect(labels).toHaveValue("shaded");
    await user.selectOptions(screen.getByRole("combobox", { name: "Overlay" }), "city-town");
    expect(labels).toBeEnabled();
    await user.selectOptions(labels, "overlay");
    expect(within(labels).getByRole("option", { selected: true })).toHaveTextContent("Cities and towns (overlay)");
    expect(history.hash()).toBe("#/?overlay=city-town&labels-on=overlay");
    await user.selectOptions(labels, "base");
    expect(history.hash()).toBe("#/?overlay=city-town&labels-on=base");
  });

  test("removing the overlay puts the labels back on the shaded layer", async () => {
    const { history, user } = setup("#/?overlay=city-town&labels-on=overlay");
    const labels = await screen.findByRole("combobox", { name: "Labels" });
    expect(labels).toHaveValue("overlay");
    await user.selectOptions(screen.getByRole("combobox", { name: "Overlay" }), "");
    expect(labels).toHaveValue("shaded");
    expect(labels).toBeDisabled();
    expect(history.hash()).toBe("");
  });

  test("the fill opacity slider shows the default and is written once moved", async () => {
    const { history } = setup("#/?shade=pvi");
    const slider = await screen.findByRole("slider", { name: "Fill opacity" });
    expect(slider).toHaveValue("45");
    expect(slider).toHaveAttribute("aria-valuetext", "45%");
    expect(history.hash()).toBe("#/?shade=pvi");
    await fireEvent.input(slider, { target: { value: "80" } });
    expect(history.hash()).toBe("#/?shade=pvi&opacity=80");
    expect(slider).toHaveAttribute("aria-valuetext", "80%");
  });

  test("map colors default to 50%, and a set opacity holds across shadings", async () => {
    const { user } = setup();
    const slider = await screen.findByRole("slider", { name: "Fill opacity" });
    expect(slider).toHaveValue("50");
    await fireEvent.input(slider, { target: { value: "30" } });
    await user.selectOptions(screen.getByRole("combobox", { name: "Shading" }), "pvi");
    expect(slider).toHaveValue("30");
  });

  test("moving the slider adds no history entries", async () => {
    const { history } = setup();
    const slider = await screen.findByRole("slider", { name: "Fill opacity" });
    for (const value of ["55", "60", "65", "70"]) await fireEvent.input(slider, { target: { value } });
    expect(history.entries).toEqual(["#/?opacity=70"]);
    expect(history.pushes).toBe(0);
  });

  test("an unknown overlay in a URL is reported and the rest of the view applies", async () => {
    const { user } = setup("#/?overlay=moon&base=city-town");
    expect(await screen.findByRole("alert")).toHaveTextContent('Overlay "moon" was not recognized.');
    expect(screen.getByRole("heading", { name: "Cities and towns" })).toBeInTheDocument();
    const overlay = screen.getByRole("combobox", { name: "Overlay" });
    expect(overlay).toHaveValue("");
    await user.selectOptions(overlay, "state-senate");
    expect(screen.queryByText(/was not recognized/)).toBeNull();
  });

  test("a failed startup load names the file and can be retried", async () => {
    const { failing, user } = setup("", new Set(["districts.json"]));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not load the district data (data/districts.json)");
    failing.clear();
    await user.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { name: "State Representative districts" })).toBeInTheDocument();
  });

  test("keyboard only: search for a town, open its tabs, and choose a district", async () => {
    const { user } = setup();
    await screen.findByRole("heading", { name: "State Representative districts" });
    await user.tab();
    expect(screen.getByRole("link", { name: "Massachusetts Legislative Atlas" })).toHaveFocus();
    await user.tab();
    expect(screen.getByRole("combobox", { name: /^Search/ })).toHaveFocus();
    await user.keyboard("bost{Enter}");
    expect(screen.getByRole("heading", { level: 2, name: "Boston" })).toBeInTheDocument();

    for (let i = 0; i < 20 && document.activeElement?.getAttribute("role") !== "tab"; i++) await user.tab();
    expect(document.activeElement).toHaveAccessibleName("Overview");
    await user.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: "Districts" })).toHaveAttribute("aria-selected", "true");
    await screen.findByRole("table", { name: "State Representative districts in Boston" });
    expect(screen.getByRole("tabpanel")).toHaveTextContent("6-9, 6-10");

    for (let i = 0; i < 20 && document.activeElement?.textContent !== "1st Suffolk"; i++) await user.tab();
    await user.keyboard("{Enter}");
    expect(screen.getByRole("heading", { level: 2, name: "1st Suffolk" })).toHaveFocus();
  });
});

describe("address lookup", () => {
  // Boston as two boxes split at longitude -71.05; see BOSTON_BOXES.
  const ADDRESS_DATA = {
    "boundaries.topojson": boxTopology(BOSTON_BOXES),
    "precincts.topojson": boxTopology(BOSTON_PRECINCT_BOXES),
    "precincts.json": precinctsFile([precinct("boston", "Boston", "1", "1"), precinct("boston", "Boston", "1", "2")]),
  };
  const WEST: Geocoder = {
    suggest: async () => [{ label: "1 Main St, Boston, MA 02108", magicKey: "k" }],
    find: async () => ({ address: "1 Main St, Boston, MA 02108", lng: -71.08, lat: 42.35 }),
  };

  function setupAddress(hash = "", geocoder: Geocoder = WEST) {
    return setup(hash, new Set(), { geocoder, data: ADDRESS_DATA });
  }

  async function locateMainStreet(user: ReturnType<typeof userEvent.setup>) {
    await user.type(await screen.findByRole("combobox", { name: /^Search/ }), "1 main st");
    await user.click(await screen.findByText("1 Main St, Boston, MA 02108"));
    return screen.findByRole("heading", { level: 2, name: "1 Main St, Boston, MA 02108" });
  }

  test("locating an address lists its town, precinct, and districts", async () => {
    const { history, user } = setupAddress("#/city-town/lowell");
    await locateMainStreet(user);
    expect(history.hash()).toBe("#/?at=42.35000,-71.08000");
    expect(history.pushes).toBe(1);
    const table = screen.getByRole("table", { name: /contain this address/ });
    expect(within(table).getByRole("row", { name: /City or town/ })).toHaveTextContent("Boston");
    expect(await within(table).findByRole("button", { name: "Boston Ward 1 Precinct 1" })).toBeInTheDocument();
    expect(within(table).getByRole("row", { name: /State Representative/ })).toHaveTextContent(
      "1st Suffolk Adrian Madaro (D-Boston)",
    );
    expect(within(table).getByRole("row", { name: /State Senate/ })).toHaveTextContent("1st Suffolk Nick Collins");
    expect(within(table).getByRole("row", { name: /Governor's Council/ })).toHaveTextContent("4th District");
    expect(within(table).getByRole("row", { name: /U.S. House/ })).toHaveTextContent("8th District Stephen Lynch");
    expect(screen.queryByRole("note")).not.toBeInTheDocument();
  });

  test("choosing a district keeps the pin and offers the way back", async () => {
    const { history, user } = setupAddress();
    await locateMainStreet(user);
    await user.click(screen.getByRole("button", { name: "8th District" }));
    expect(screen.getByRole("heading", { level: 2, name: "8th District" })).toBeInTheDocument();
    expect(history.hash()).toBe("#/us-house/eighth?at=42.35000,-71.08000");
    await user.click(screen.getByRole("button", { name: "Back to 1 Main St, Boston, MA 02108" }));
    expect(screen.getByRole("heading", { level: 2, name: "1 Main St, Boston, MA 02108" })).toBeInTheDocument();
    expect(history.hash()).toBe("#/?at=42.35000,-71.08000");
  });

  test("Escape with a district selected returns to the address", async () => {
    const { user } = setupAddress();
    await locateMainStreet(user);
    await user.click(within(screen.getByRole("row", { name: /State Senate/ })).getByRole("button"));
    expect(screen.getByRole("heading", { level: 2, name: "1st Suffolk" })).toBeInTheDocument();
    await user.keyboard("{Escape}");
    expect(screen.getByRole("heading", { level: 2, name: "1 Main St, Boston, MA 02108" })).toBeInTheDocument();
  });

  test("the clear button removes the pin, and Back brings it back", async () => {
    const { history, user } = setupAddress();
    await locateMainStreet(user);
    await user.click(screen.getByRole("button", { name: "Remove the address pin" }));
    expect(history.hash()).toBe("");
    expect(screen.getByRole("heading", { level: 2, name: "State Representative districts" })).toBeInTheDocument();
    history.back();
    expect(await screen.findByRole("heading", { level: 2, name: "1 Main St, Boston, MA 02108" })).toBeInTheDocument();
  });

  test("a shared link names the town in place of the address", async () => {
    setupAddress("#/?at=42.35,-71.02");
    expect(await screen.findByRole("heading", { level: 2, name: "Pinned location in Boston" })).toBeInTheDocument();
    expect(screen.getByRole("row", { name: /State Representative/ })).toHaveTextContent("10th Suffolk");
  });

  test("an address near a district line is flagged", async () => {
    setupAddress("#/?at=42.35,-71.0504");
    await screen.findByRole("heading", { level: 2, name: "Pinned location in Boston" });
    const note = screen.getByRole("note");
    expect(note).toHaveTextContent("within 75 meters of a State Representative boundary");
    expect(within(note).getByRole("link", { name: /voter lookup/ })).toHaveAttribute(
      "href",
      "https://www.sec.state.ma.us/WhereDoIVoteMA/WhereDoIVote",
    );
  });

  test("a point in a URL outside every town is reported and the rest of the view applies", async () => {
    setupAddress("#/?base=city-town&at=42.35,-70.5");
    expect(await screen.findByRole("alert")).toHaveTextContent("not inside a Massachusetts city or town");
    expect(screen.getByRole("heading", { name: "Cities and towns" })).toBeInTheDocument();
  });

  test("the page title removes the pin", async () => {
    const { history, user } = setupAddress("#/?at=42.35,-71.08");
    await screen.findByRole("heading", { level: 2, name: "Pinned location in Boston" });
    await user.click(screen.getByRole("link", { name: "Massachusetts Legislative Atlas" }));
    expect(history.hash()).toBe("");
  });
});
