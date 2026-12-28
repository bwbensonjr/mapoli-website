import { expect, test } from "vitest";
import { FakeHistory, testAtlas } from "../test/fixtures";
import { AppState } from "./app.svelte";
import { DataLoader } from "./data/loader";

function setup(hash: string) {
  const history = new FakeHistory(hash);
  const app = new AppState(testAtlas(), new DataLoader("http://atlas.test/", async () => new Response("{}")), history);
  return { app, history };
}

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
