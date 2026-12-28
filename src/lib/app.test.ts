import { expect, test } from "vitest";
import { BOSTON_BOXES, boxTopology, FakeHistory, testAtlas } from "../test/fixtures";
import { AppState } from "./app.svelte";
import { Atlas } from "./data/atlas";
import { DataLoader } from "./data/loader";
import type { Geocoder } from "./geocode";

const noGeocoder: Geocoder = {
  suggest: async () => [],
  find: async () => null,
};

function setup(hash: string) {
  const history = new FakeHistory(hash);
  const base = testAtlas();
  const atlas = new Atlas({
    manifest: base.manifest,
    boundaries: boxTopology(BOSTON_BOXES),
    districts: { census_year: 2024, districts: base.districts, offices: base.offices, pvi_year: 2024, schema_version: 1 },
    municipalities: { census_year: 2024, municipalities: base.municipalities, pvi_year: 2024, schema_version: 1 },
    overlaps: { census_year: 2024, pairs: [], schema_version: 1 },
  });
  const loader = new DataLoader("http://atlas.test/", async () => new Response("{}"));
  const app = new AppState(atlas, loader, history, noGeocoder);
  return { app, history };
}

test("locating an address pins it, keeps the text in memory only, and fits the map", () => {
  const { app, history } = setup("#/city-town/lowell");
  const message = app.locateAddress({ address: "1 Main St, Boston, MA 02108", lng: -71.080001, lat: 42.350004 });
  expect(message).toBeNull();
  expect(app.view.at).toEqual([42.35, -71.08]);
  expect(app.view.selected).toBeNull();
  expect(app.pinnedAddress).toBe("1 Main St, Boston, MA 02108");
  expect(app.location?.town.id).toBe("city-town/boston");
  expect(app.location?.districts["state-rep"]?.id).toBe("state-rep/first-suffolk");
  expect(app.pinFit).toBe(1);
  expect(history.hash()).toBe("#/?at=42.35000,-71.08000");
  expect(history.hash()).not.toContain("Main");
  history.back();
  expect(app.pinnedAddress).toBeNull();
  expect(app.view.selected).toBe("city-town/lowell");
  app.destroy();
});

test("an address outside every town is not pinned", () => {
  const { app, history } = setup("");
  const message = app.locateAddress({ address: "1 Sea Rd, Nantucket, MA 02554", lng: -70.5, lat: 42.35 });
  expect(message).toBe("That address is not inside a Massachusetts city or town.");
  expect(app.view.at).toBeNull();
  expect(history.pushes).toBe(0);
  app.destroy();
});

test("a pin from a shared link has a location but no street address", () => {
  const { app } = setup("#/?at=42.35,-71.02");
  expect(app.pinnedAddress).toBeNull();
  expect(app.location?.districts["state-rep"]?.id).toBe("state-rep/tenth-suffolk");
  app.destroy();
});

test("the reset view request leaves the selection, URL, and history alone", () => {
  const { app, history } = setup("#/city-town/lowell?base=state-senate");
  const before = [...history.entries];
  app.requestStateFit();
  app.requestStateFit();
  expect(app.stateFit).toBe(2);
  expect(app.view.selected).toBe("city-town/lowell");
  expect(history.entries).toEqual(before);
  expect(history.pushes).toBe(0);
  app.destroy();
});

test("resetting the view restores the defaults, clears the highlight, and fits the state", () => {
  const { app, history } = setup("#/city-town/lowell?base=state-senate");
  app.hover("state-rep/tenth-suffolk");
  app.resetView();
  expect(app.view.selected).toBeNull();
  expect(app.view.base).toBe("state-rep");
  expect(app.highlight).toBeNull();
  expect(app.stateFit).toBe(1);
  expect(history.pushes).toBe(1);
  app.destroy();
});
