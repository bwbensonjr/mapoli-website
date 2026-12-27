import { describe, expect, test } from "vitest";
import {
  clampPvi,
  legendFor,
  MAP_COLORS,
  mapColorFill,
  PARTY_COLORS,
  partyFill,
  pviColor,
  pviFill,
  pviTick,
  swatchBackground,
} from "./shading";

describe("PVI scale", () => {
  test("saturates at 15 points either way", () => {
    expect(clampPvi(40)).toBe(15);
    expect(clampPvi(-22.5)).toBe(-15);
    expect(pviColor(40)).toBe(pviColor(15));
    expect(pviColor(-40)).toBe(pviColor(-15));
    expect(pviColor(15)).toBe("#2166ac");
    expect(pviColor(-15)).toBe("#b2182b");
  });

  test("is neutral at EVEN and interpolates between stops", () => {
    expect(pviColor(0)).toBe("#f7f7f7");
    expect(pviColor(3.75)).not.toBe(pviColor(0));
    expect(pviColor(3.75)).not.toBe(pviColor(7.5));
    expect(pviColor(7.5)).toBe("#67a9cf");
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
    expect(legend?.ramp?.map((t) => t.label)).toEqual(["R+15", "R+7.5", "EVEN", "D+7.5", "D+15"]);
    expect(legend?.note).toBe("Leans past 15 points share the darkest shade.");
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
