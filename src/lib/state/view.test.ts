import { describe, expect, test } from "vitest";
import { DEFAULT_VIEW, parseFragment, serializeFragment, type ViewState } from "./view";
import { FakeHistory } from "../../test/fixtures";
import { browserHistory, ViewStore } from "./store.svelte";

describe("URL fragment", () => {
  test("the default view has an empty fragment", () => {
    expect(serializeFragment(DEFAULT_VIEW)).toBe("");
    expect(parseFragment("")).toEqual(DEFAULT_VIEW);
    expect(parseFragment("#")).toEqual(DEFAULT_VIEW);
    expect(parseFragment("#/")).toEqual(DEFAULT_VIEW);
  });

  test("a shared view round-trips", () => {
    const view: ViewState = {
      selected: "state-senate/first-middlesex",
      base: "state-rep",
      overlays: [],
      shading: "colors",
      tab: "overlaps",
    };
    const hash = serializeFragment(view);
    expect(hash).toBe("#/state-senate/first-middlesex?tab=overlaps");
    expect(parseFragment(hash)).toEqual(view);
  });

  test("every non-default value is written and read back", () => {
    const view: ViewState = {
      selected: "precinct/boston-6-9",
      base: "state-senate",
      overlays: ["precinct", "state-rep", "us-house"],
      shading: "party",
      tab: "overview",
    };
    const hash = serializeFragment(view);
    expect(hash).toBe(
      "#/precinct/boston-6-9?base=state-senate&overlays=precinct,state-rep,us-house&shade=party",
    );
    expect(parseFragment(hash)).toEqual(view);
  });

  test("an overlay is written explicitly", () => {
    const view: ViewState = { ...DEFAULT_VIEW, overlays: ["city-town"] };
    expect(serializeFragment(view)).toBe("#/?overlays=city-town");
    expect(parseFragment("#/?overlays=city-town")).toEqual(view);
  });

  test("an unknown feature identifier is kept for the app to report", () => {
    const view = parseFragment("#/state-rep/no-such-district?base=city-town&tab=municipalities");
    expect(view.selected).toBe("state-rep/no-such-district");
    expect(view.base).toBe("city-town");
    expect(view.tab).toBe("municipalities");
  });

  test("malformed values fall back to the defaults", () => {
    const view = parseFragment("#/not an id?base=moon&overlays=state-senate,moon&shade=loud&tab=<b>");
    expect(view).toEqual({ ...DEFAULT_VIEW, overlays: ["state-senate"] });
  });

  test("the base layer cannot also be an overlay", () => {
    const view = parseFragment("#/?base=city-town&overlays=city-town,state-senate");
    expect(view.overlays).toEqual(["state-senate"]);
    expect(serializeFragment(view)).toBe("#/?base=city-town&overlays=state-senate");
  });

  test("party shading is only kept for district layers", () => {
    expect(parseFragment("#/?base=city-town&shade=party").shading).toBe("colors");
    expect(parseFragment("#/?base=gov-council&shade=party").shading).toBe("party");
  });

  test("map colors are kept for every layer, and the old none falls back to map colors", () => {
    expect(parseFragment("#/?base=precinct&shade=colors").shading).toBe("colors");
    expect(parseFragment("#/?base=state-rep&shade=colors").shading).toBe("colors");
    expect(parseFragment("#/?base=city-town&shade=none").shading).toBe("colors");
  });
});

describe("history", () => {
  test("opening a URL restores its view", () => {
    const history = new FakeHistory("#/city-town/boston?base=state-rep&tab=districts");
    const store = new ViewStore(history);
    expect(store.selected).toBe("city-town/boston");
    expect(store.tab).toBe("districts");
    expect(history.entries).toEqual(["#/city-town/boston?tab=districts"]);
  });

  test("each selection adds an entry, and Back restores the previous one", () => {
    const history = new FakeHistory();
    const store = new ViewStore(history);
    store.select("city-town/boston");
    store.setTab("voting");
    store.setBase("city-town");
    store.select("state-rep/tenth-suffolk");
    expect(history.pushes).toBe(2);
    expect(store.tab).toBe("overview");
    history.back();
    expect(store.selected).toBe("city-town/boston");
    expect(store.tab).toBe("voting");
    expect(store.base).toBe("city-town");
    history.forward();
    expect(store.selected).toBe("state-rep/tenth-suffolk");
  });

  test("overlay, shading, and tab changes replace the current entry", () => {
    const history = new FakeHistory();
    const store = new ViewStore(history);
    store.select("city-town/boston");
    for (const layer of ["state-senate", "us-house", "gov-council"] as const) {
      store.setOverlay(layer, true);
      store.setOverlay(layer, false);
    }
    store.setShading("colors");
    expect(history.entries).toHaveLength(2);
    history.back();
    expect(store.selected).toBeNull();
  });

  test("selecting a district of another office keeps the tab", () => {
    const store = new ViewStore(new FakeHistory());
    store.select("state-senate/first-middlesex", "overlaps");
    store.select("state-rep/tenth-suffolk");
    expect(store.tab).toBe("overlaps");
    store.select("city-town/boston");
    expect(store.tab).toBe("overview");
  });

  test("selecting the selected feature again adds nothing", () => {
    const history = new FakeHistory();
    const store = new ViewStore(history);
    store.select("city-town/boston");
    store.select("city-town/boston");
    expect(history.pushes).toBe(1);
  });

  test("clearing the selection adds an entry and keeps the layers", () => {
    const history = new FakeHistory();
    const store = new ViewStore(history);
    store.setBase("state-senate");
    store.select("state-senate/first-middlesex", "overlaps");
    store.select(null);
    expect(history.entries).toEqual([
      "#/?base=state-senate",
      "#/state-senate/first-middlesex?base=state-senate&tab=overlaps",
      "#/?base=state-senate",
    ]);
  });

  test("making the overlaid layer the base turns its overlay off", () => {
    const store = new ViewStore(new FakeHistory("#/?overlays=city-town"));
    expect(store.overlays).toEqual(["city-town"]);
    store.setBase("city-town");
    expect(store.overlays).toEqual([]);
    store.setBase("state-rep");
    expect(store.overlays).toEqual([]);
  });

  test("the browser's history works with the real window", () => {
    window.history.replaceState(null, "", "/atlas/#/city-town/lowell");
    const store = new ViewStore(browserHistory(window));
    expect(store.selected).toBe("city-town/lowell");
    store.select("state-rep/first-middlesex");
    expect(window.location.pathname).toBe("/atlas/");
    expect(window.location.hash).toBe("#/state-rep/first-middlesex");
    store.destroy();
  });
});
