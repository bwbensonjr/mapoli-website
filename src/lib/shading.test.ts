import { describe, expect, test } from "vitest";
import {
  clampPvi,
  FILL_OPACITY,
  fillOpacity,
  legendFor,
  MAP_COLORS,
  mapColorFill,
  PARTY_COLORS,
  partyFill,
  pviColor,
  pviFill,
  pviTick,
  SELECTED_FILL_OPACITY,
  swatchBackground,
} from "./shading";

describe("PVI scale", () => {
  test("saturates at 40 points either way", () => {
    expect(clampPvi(47)).toBe(40);
    expect(clampPvi(-52.5)).toBe(-40);
    expect(pviColor(47)).toBe(pviColor(40));
    expect(pviColor(-47)).toBe(pviColor(-40));
    expect(pviColor(40)).toBe("#053061");
    expect(pviColor(-40)).toBe("#67001f");
  });

  test("is neutral at EVEN and interpolates between stops", () => {
    expect(pviColor(0)).toBe("#f7f7f7");
    expect(pviColor(2.5)).not.toBe(pviColor(0));
    expect(pviColor(2.5)).not.toBe(pviColor(5));
    expect(pviColor(20)).toBe("#4393c3");
  });

  test("Boston's precinct range gets distinct shades", () => {
    const shades = [15, 20, 25, 30, 35, 40].map(pviColor);
    expect(new Set(shades).size).toBe(shades.length);
  });

  test("a missing value is drawn in the no-data class", () => {
    expect(pviFill(null)).toEqual({ kind: "no-data" });
    expect(pviFill(undefined)).toEqual({ kind: "no-data" });
    expect(pviFill(Number.NaN)).toEqual({ kind: "no-data" });
    expect(pviFill(0)).toEqual({ kind: "color", color: "#f7f7f7" });
  });
});

describe("legend", () => {
  test("PVI legend labels the clamp and has a no-data class", () => {
    const legend = legendFor("pvi");
    expect(legend?.ramp?.map((t) => t.label)).toEqual(["R+40", "R+20", "EVEN", "D+20", "D+40"]);
    expect(legend?.note).toBe("Leans past 40 points share the darkest shade.");
    expect(legend?.items).toEqual([{ label: "No data", fill: { kind: "no-data" } }]);
    expect(swatchBackground(legend!.items[0].fill)).toContain("repeating-linear-gradient");
  });

  test("party legend uses the map's party colors", () => {
    const legend = legendFor("party");
    expect(legend?.items.map((i) => i.fill)).toEqual([
      partyFill("D"),
      partyFill("R"),
      partyFill("O"),
    ]);
    expect(partyFill("R")).toEqual({ kind: "color", color: PARTY_COLORS.R });
  });

  test("the map colors legend says the colors carry no meaning", () => {
    const legend = legendFor("colors");
    expect(legend.title).toBe("Map colors");
    expect(legend.note).toMatch(/no meaning/);
    expect(legend.items).toEqual([]);
    expect(mapColorFill(MAP_COLORS.length + 1)).toEqual({ kind: "color", color: MAP_COLORS[1] });
    expect(mapColorFill(undefined)).toEqual({ kind: "no-data" });
    expect(pviTick(-7.5)).toBe("R+7.5");
  });
});

describe("fill opacity", () => {
  test("is translucent for every shading, and lighter still when selected", () => {
    for (const shading of ["pvi", "party", "colors"] as const) {
      expect(fillOpacity(shading)).toBe(FILL_OPACITY[shading]);
      expect(fillOpacity(shading)).toBeGreaterThan(0.3);
      expect(fillOpacity(shading)).toBeLessThanOrEqual(0.5);
      expect(fillOpacity(shading, true)).toBeLessThan(fillOpacity(shading));
    }
  });

  test("follows the user's setting for every shading", () => {
    for (const shading of ["pvi", "party", "colors"] as const) {
      expect(fillOpacity(shading, false, 80)).toBeCloseTo(0.8);
      expect(fillOpacity(shading, false, 30)).toBeCloseTo(0.3);
    }
  });

  test("keeps the selected fill clearly lighter at every setting", () => {
    for (const percent of [10, 45, 90]) {
      expect(fillOpacity("pvi", true, percent)).toBeLessThan(fillOpacity("pvi", false, percent) / 2);
    }
    expect(fillOpacity("pvi", true, 45)).toBeCloseTo(SELECTED_FILL_OPACITY);
  });

  test("gives map colors at least the opacity of PVI and party", () => {
    expect(fillOpacity("colors")).toBeGreaterThanOrEqual(fillOpacity("pvi"));
    expect(fillOpacity("pvi")).toBe(fillOpacity("party"));
  });
});
