import { describe, expect, test } from "vitest";
import {
  DEFAULT_VIEW,
  effectiveShading,
  labeledLayer,
  outlinedLayer,
  parseFragment,
  serializeFragment,
  shadedLayer,
  type ViewState,
} from "./view";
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
      overlay: null,
      shadeOn: "base",
      shading: "colors",
      labelsOn: "shaded",
      opacity: null,
      tab: "overlaps",
      at: null,
      overlayError: null,
    };
    const hash = serializeFragment(view);
    expect(hash).toBe("#/state-senate/first-middlesex?tab=overlaps");
    expect(parseFragment(hash)).toEqual(view);
  });

  test("every non-default value is written and read back", () => {
    const view: ViewState = {
      selected: "precinct/boston-6-9",
      base: "state-senate",
      overlay: "us-house",
      shadeOn: "overlay",
      shading: "party",
      labelsOn: "base",
      opacity: 70,
      tab: "overview",
      at: [42.35928, -71.06236],
      overlayError: null,
    };
    const hash = serializeFragment(view);
    expect(hash).toBe(
      "#/precinct/boston-6-9?base=state-senate&overlay=us-house&shade-on=overlay&shade=party&labels-on=base&opacity=70&at=42.35928,-71.06236",
    );
    expect(parseFragment(hash)).toEqual(view);
  });

  test("a pinned point is written with five decimals and read back", () => {
    const view: ViewState = { ...DEFAULT_VIEW, at: [42.359284652567, -71.06235959151] };
    expect(serializeFragment(view)).toBe("#/?at=42.35928,-71.06236");
    expect(parseFragment("#/?at=42.35928,-71.06236").at).toEqual([42.35928, -71.06236]);
    expect(parseFragment("#/?at=42.3,-71.06").at).toEqual([42.3, -71.06]);
    expect(serializeFragment(parseFragment("#/?at=42.3,-71.06"))).toBe("#/?at=42.30000,-71.06000");
  });

  test("an invalid or distant point is ignored and the rest applies", () => {
    for (const at of ["91,-71", "boston", "42.3", "42.3,-71.06,1", "40.7,-74.0"]) {
      const view = parseFragment(`#/city-town/boston?base=state-senate&at=${at}`);
      expect(view.at).toBeNull();
      expect(view.selected).toBe("city-town/boston");
      expect(view.base).toBe("state-senate");
    }
  });

  test("an overlay is written explicitly", () => {
    const view: ViewState = { ...DEFAULT_VIEW, overlay: "city-town" };
    expect(serializeFragment(view)).toBe("#/?overlay=city-town");
    expect(parseFragment("#/?overlay=city-town")).toEqual(view);
  });

  test("shading the base layer is the default and is left out", () => {
    expect(serializeFragment({ ...DEFAULT_VIEW, overlay: "city-town", shadeOn: "base" })).toBe(
      "#/?overlay=city-town",
    );
  });

  test("shade-on needs an overlay", () => {
    const view = parseFragment("#/?shade-on=overlay");
    expect(view.shadeOn).toBe("base");
    expect(serializeFragment(view)).toBe("");
  });

  test("an unknown overlay is reported and not drawn", () => {
    const view = parseFragment("#/?overlay=moon&base=state-senate&shade=pvi");
    expect(view.overlay).toBeNull();
    expect(view.overlayError).toBe("moon");
    expect(view.base).toBe("state-senate");
    expect(view.shading).toBe("pvi");
    expect(serializeFragment(view)).toBe("#/?base=state-senate&shade=pvi");
  });

  test("the old plural parameter is ignored", () => {
    const view = parseFragment("#/?overlays=city-town");
    expect(view.overlay).toBeNull();
    expect(view.overlayError).toBeNull();
  });

  test("an unknown feature identifier is kept for the app to report", () => {
    const view = parseFragment("#/state-rep/no-such-district?base=city-town&tab=municipalities");
    expect(view.selected).toBe("state-rep/no-such-district");
    expect(view.base).toBe("city-town");
    expect(view.tab).toBe("municipalities");
  });

  test("label placement is written only when fixed to a layer", () => {
    expect(serializeFragment({ ...DEFAULT_VIEW, overlay: "city-town", labelsOn: "overlay" })).toBe(
      "#/?overlay=city-town&labels-on=overlay",
    );
    expect(serializeFragment({ ...DEFAULT_VIEW, overlay: "city-town", labelsOn: "base" })).toBe(
      "#/?overlay=city-town&labels-on=base",
    );
    expect(serializeFragment({ ...DEFAULT_VIEW, overlay: "city-town", labelsOn: "shaded" })).toBe(
      "#/?overlay=city-town",
    );
    expect(parseFragment("#/?overlay=city-town&labels-on=overlay").labelsOn).toBe("overlay");
  });

  test("labels-on needs an overlay", () => {
    const view = parseFragment("#/?labels-on=overlay");
    expect(view.labelsOn).toBe("shaded");
    expect(serializeFragment(view)).toBe("");
  });

  test("opacity is written once set, and snaps to the slider's steps", () => {
    expect(serializeFragment({ ...DEFAULT_VIEW, opacity: 70 })).toBe("#/?opacity=70");
    expect(parseFragment("#/?opacity=70").opacity).toBe(70);
    expect(parseFragment("#/?opacity=72").opacity).toBe(70);
    expect(parseFragment("#/?opacity=88").opacity).toBe(90);
  });

  test("invalid label placement and opacity are ignored", () => {
    for (const hash of ["#/?opacity=300", "#/?opacity=5", "#/?opacity=-20", "#/?opacity=abc", "#/?opacity="]) {
      expect(parseFragment(hash).opacity).toBeNull();
    }
    const view = parseFragment("#/?base=state-senate&overlay=city-town&labels-on=moon&opacity=300");
    expect(view.labelsOn).toBe("shaded");
    expect(view.opacity).toBeNull();
    expect(serializeFragment(view)).toBe("#/?base=state-senate&overlay=city-town");
  });

  test("old URLs without the new parameters open with the defaults", () => {
    const view = parseFragment("#/?base=state-senate&overlay=precinct&shade=pvi");
    expect(view.labelsOn).toBe("shaded");
    expect(view.opacity).toBeNull();
  });

  test("malformed values fall back to the defaults", () => {
    const view = parseFragment("#/not an id?base=moon&shade-on=loud&shade=loud&tab=<b>");
    expect(view).toEqual(DEFAULT_VIEW);
  });

  test("the base layer cannot also be the overlay", () => {
    const view = parseFragment("#/?base=city-town&overlay=city-town");
    expect(view.overlay).toBeNull();
    expect(view.overlayError).toBe("city-town");
    expect(serializeFragment(view)).toBe("#/?base=city-town");
  });

  test("party shading is only kept for district layers", () => {
    expect(parseFragment("#/?base=city-town&shade=party").shading).toBe("colors");
    expect(parseFragment("#/?base=gov-council&shade=party").shading).toBe("party");
  });

  test("party shading is kept when the shaded overlay is a district layer", () => {
    expect(parseFragment("#/?base=city-town&overlay=state-senate&shade-on=overlay&shade=party").shading).toBe(
      "party",
    );
    const towns = parseFragment("#/?base=state-senate&overlay=city-town&shade-on=overlay&shade=party");
    expect(towns.shading).toBe("party");
    expect(effectiveShading(towns)).toBe("colors");
    expect(parseFragment("#/?base=city-town&overlay=precinct&shade=party").shading).toBe("colors");
  });

  test("map colors are kept for every layer, and the old none falls back to map colors", () => {
    expect(parseFragment("#/?base=precinct&shade=colors").shading).toBe("colors");
    expect(parseFragment("#/?base=state-rep&shade=colors").shading).toBe("colors");
    expect(parseFragment("#/?base=city-town&shade=none").shading).toBe("colors");
  });
});

describe("shaded layer", () => {
  const senate: ViewState = { ...DEFAULT_VIEW, base: "state-senate", overlay: "precinct" };

  test("with no overlay the base layer is shaded", () => {
    const view = { ...DEFAULT_VIEW, selected: "state-rep/tenth-suffolk" };
    expect(shadedLayer(view)).toBe("state-rep");
    expect(outlinedLayer(view)).toBeNull();
  });

  test("the user can shade the overlay", () => {
    const view: ViewState = { ...senate, shadeOn: "overlay" };
    expect(shadedLayer(view)).toBe("precinct");
    expect(outlinedLayer(view)).toBe("state-senate");
  });

  test("selecting a district shades the overlay", () => {
    const view: ViewState = { ...senate, selected: "state-senate/first-middlesex" };
    expect(shadedLayer(view)).toBe("precinct");
    expect(outlinedLayer(view)).toBe("state-senate");
    expect(shadedLayer({ ...view, selected: null })).toBe("state-senate");
  });

  test("a dismissed district keeps the base layer shaded", () => {
    const view: ViewState = { ...senate, selected: "state-senate/first-middlesex" };
    expect(shadedLayer(view, "state-senate/first-middlesex")).toBe("state-senate");
    expect(shadedLayer({ ...view, selected: "state-rep/tenth-suffolk" }, "state-senate/first-middlesex")).toBe(
      "precinct",
    );
  });

  test("selecting a town or precinct does not switch", () => {
    expect(shadedLayer({ ...senate, selected: "city-town/lowell" })).toBe("state-senate");
    expect(shadedLayer({ ...senate, selected: "precinct/boston-6-9" })).toBe("state-senate");
  });

  test("party shading is drawn as map colors on a layer without incumbents", () => {
    const view: ViewState = {
      ...DEFAULT_VIEW,
      base: "state-senate",
      overlay: "city-town",
      shading: "party",
      selected: "state-senate/first-middlesex",
    };
    expect(effectiveShading(view)).toBe("colors");
    expect(effectiveShading({ ...view, selected: null })).toBe("party");
  });
});

describe("labeled layer", () => {
  const senate: ViewState = { ...DEFAULT_VIEW, base: "state-senate", overlay: "precinct" };
  const selected: ViewState = { ...senate, selected: "state-senate/first-middlesex" };

  test("with no overlay the base layer is labeled", () => {
    expect(labeledLayer({ ...DEFAULT_VIEW, labelsOn: "overlay" })).toBe("state-rep");
  });

  test("by default the labels follow the shading, through the district switch", () => {
    expect(labeledLayer(senate)).toBe("state-senate");
    expect(labeledLayer(selected)).toBe("precinct");
    expect(labeledLayer(selected, "state-senate/first-middlesex")).toBe("state-senate");
  });

  test("labels fixed to a layer ignore the district switch", () => {
    expect(labeledLayer({ ...selected, labelsOn: "base" })).toBe("state-senate");
    expect(labeledLayer({ ...senate, labelsOn: "overlay" })).toBe("precinct");
    expect(labeledLayer({ ...senate, shadeOn: "overlay", labelsOn: "base" })).toBe("state-senate");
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

  test("reset returns to the default view with one entry, and Back undoes it", () => {
    const history = new FakeHistory("#/state-senate/first-middlesex?base=state-senate&overlay=precinct&opacity=70");
    const store = new ViewStore(history);
    store.reset();
    expect(history.pushes).toBe(1);
    expect(history.hash()).toBe(serializeFragment(DEFAULT_VIEW));
    expect(store.state).toEqual(DEFAULT_VIEW);
    history.back();
    expect(store.selected).toBe("state-senate/first-middlesex");
    expect(store.base).toBe("state-senate");
    expect(store.opacity).toBe(70);
  });

  test("locating pins the point, clears the selection, and adds an entry", () => {
    const history = new FakeHistory("#/city-town/lowell?tab=voting");
    const store = new ViewStore(history);
    store.locate([42.26259, -71.80229]);
    expect(history.pushes).toBe(1);
    expect(store.selected).toBeNull();
    expect(store.tab).toBe("overview");
    expect(history.hash()).toBe("#/?at=42.26259,-71.80229");
    history.back();
    expect(store.at).toBeNull();
    expect(store.selected).toBe("city-town/lowell");
  });

  test("the pin stays while its districts are selected and cleared", () => {
    const history = new FakeHistory("#/?at=42.35928,-71.06236");
    const store = new ViewStore(history);
    store.select("state-senate/first-suffolk");
    expect(store.at).toEqual([42.35928, -71.06236]);
    store.select(null);
    expect(store.at).toEqual([42.35928, -71.06236]);
    expect(store.selected).toBeNull();
  });

  test("clearing the pin adds an entry that Back undoes", () => {
    const history = new FakeHistory("#/?at=42.35928,-71.06236");
    const store = new ViewStore(history);
    store.clearPin();
    expect(history.pushes).toBe(1);
    expect(store.at).toBeNull();
    expect(history.hash()).toBe("");
    store.clearPin();
    expect(history.pushes).toBe(1);
    history.back();
    expect(store.at).toEqual([42.35928, -71.06236]);
  });

  test("reset removes the pin", () => {
    const history = new FakeHistory("#/?at=42.35928,-71.06236");
    const store = new ViewStore(history);
    store.reset();
    expect(store.at).toBeNull();
    expect(history.hash()).toBe("");
    expect(history.pushes).toBe(1);
  });

  test("reset at the default view adds no entry and clears an overlay error", () => {
    const history = new FakeHistory("#/?overlay=moon");
    const store = new ViewStore(history);
    expect(store.state.overlayError).toBe("moon");
    store.reset();
    expect(history.pushes).toBe(0);
    expect(store.state.overlayError).toBeNull();
  });

  test("overlay, shading, and tab changes replace the current entry", () => {
    const history = new FakeHistory();
    const store = new ViewStore(history);
    store.select("city-town/boston");
    for (const layer of ["state-senate", "us-house", "gov-council"] as const) {
      store.setOverlay(layer);
      store.setShadeOn("overlay");
    }
    store.setOverlay(null);
    store.setShading("colors");
    expect(history.entries).toHaveLength(2);
    history.back();
    expect(store.selected).toBeNull();
  });

  test("label and opacity changes replace the current entry", () => {
    const history = new FakeHistory("#/?overlay=city-town");
    const store = new ViewStore(history);
    store.select("city-town/boston");
    store.setLabelsOn("overlay");
    for (const opacity of [50, 55, 60, 65]) store.setOpacity(opacity);
    expect(history.entries).toHaveLength(2);
    expect(history.entries.at(-1)).toBe("#/city-town/boston?overlay=city-town&labels-on=overlay&opacity=65");
    expect(store.labeledLayer).toBe("city-town");
    expect(store.opacity).toBe(65);
    history.back();
    expect(store.selected).toBeNull();
  });

  test("removing the labeled overlay puts the labels back on the shaded layer", () => {
    const store = new ViewStore(new FakeHistory("#/?base=state-senate&overlay=city-town&labels-on=overlay"));
    expect(store.labeledLayer).toBe("city-town");
    store.setOverlay(null);
    expect(store.labelsOn).toBe("shaded");
    expect(store.labeledLayer).toBe("state-senate");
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
    const store = new ViewStore(new FakeHistory("#/?overlay=city-town&shade-on=overlay"));
    expect(store.overlay).toBe("city-town");
    store.setBase("city-town");
    expect(store.overlay).toBeNull();
    expect(store.shadeOn).toBe("base");
    store.setBase("state-rep");
    expect(store.overlay).toBeNull();
  });

  test("choosing an overlay clears an invalid one from the URL", () => {
    const history = new FakeHistory("#/?overlay=moon");
    const store = new ViewStore(history);
    expect(store.overlayError).toBe("moon");
    expect(history.entries).toEqual([""]);
    store.setOverlay(null);
    expect(store.overlayError).toBeNull();
  });

  test("picking the base layer during the automatic switch holds for that district", () => {
    const history = new FakeHistory("#/?base=state-senate&overlay=precinct");
    const store = new ViewStore(history);
    store.select("state-senate/first-middlesex");
    expect(store.shadedLayer).toBe("precinct");
    store.setShadeOn("base");
    expect(store.shadedLayer).toBe("state-senate");
    expect(history.entries.at(-1)).not.toContain("shade-on");
    store.setTab("overlaps");
    expect(store.shadedLayer).toBe("state-senate");
    store.select("state-senate/second-middlesex");
    expect(store.shadedLayer).toBe("precinct");
  });

  test("the base-layer pick ends when Back changes the selection", () => {
    const history = new FakeHistory("#/?base=state-senate&overlay=precinct");
    const store = new ViewStore(history);
    store.select("state-senate/first-middlesex");
    store.setShadeOn("base");
    store.select(null);
    history.back();
    expect(store.selected).toBe("state-senate/first-middlesex");
    expect(store.shadedLayer).toBe("precinct");
  });

  test("the automatic switch is not written to the URL", () => {
    const history = new FakeHistory("#/?base=state-senate&overlay=precinct");
    const store = new ViewStore(history);
    store.select("state-senate/first-middlesex");
    expect(store.shadedLayer).toBe("precinct");
    expect(history.entries.at(-1)).toBe("#/state-senate/first-middlesex?base=state-senate&overlay=precinct");
    store.select(null);
    expect(store.shadedLayer).toBe("state-senate");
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
