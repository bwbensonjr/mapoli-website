import { describe, expect, test } from "vitest";
import { BOSTON_BOXES, BOSTON_PRECINCT_BOXES, boxTopology } from "../../test/fixtures";
import { GeometryIndex } from "./geo";
import { distanceToEdge, featureAt, locate } from "./locate";

function index(): GeometryIndex {
  const geometry = new GeometryIndex(boxTopology(BOSTON_BOXES));
  geometry.addPrecincts(boxTopology(BOSTON_PRECINCT_BOXES));
  return geometry;
}

describe("locate", () => {
  test("finds the town and a district of each office", () => {
    const found = locate(index(), -71.08, 42.35);
    expect(found?.town.id).toBe("city-town/boston");
    expect(Object.fromEntries(Object.entries(found!.districts).map(([k, f]) => [k, f!.id]))).toEqual({
      "state-rep": "state-rep/first-suffolk",
      "state-senate": "state-senate/first-suffolk",
      "gov-council": "gov-council/fourth",
      "us-house": "us-house/eighth",
    });
    expect(found?.near).toEqual([]);
  });

  test("finds the precinct", () => {
    const geometry = index();
    expect(featureAt(geometry.layer("precinct")!, -71.02, 42.35)?.id).toBe("precinct/boston-1-2");
  });

  test("returns null outside every town", () => {
    expect(locate(index(), -70.5, 42.35)).toBeNull();
  });

  test("flags a point near a line between districts", () => {
    // About 33 m west of the line between 1st and 10th Suffolk.
    const found = locate(index(), -71.0504, 42.35);
    expect(found?.districts["state-rep"]?.id).toBe("state-rep/first-suffolk");
    expect(found?.near).toEqual(["state-rep"]);
  });

  test("does not flag a point 200 m from the line", () => {
    expect(locate(index(), -71.0525, 42.35)?.near).toEqual([]);
  });

  test("does not flag the edge of a town with no neighbor there", () => {
    // 30 m inside Boston's eastern edge, where no other town is.
    expect(locate(index(), -71.00037, 42.35)?.near).toEqual([]);
  });
});

describe("distanceToEdge", () => {
  test("measures meters to the nearest side", () => {
    const geometry = index();
    const west = geometry.feature("state-rep/first-suffolk")!;
    expect(distanceToEdge(west.geometry, -71.0504, 42.35)).toBeGreaterThan(30);
    expect(distanceToEdge(west.geometry, -71.0504, 42.35)).toBeLessThan(35);
  });

  test("counts holes as edges", () => {
    const ring = (w: number, s: number, e: number, n: number) => [[w, s], [e, s], [e, n], [w, n], [w, s]];
    const donut = { type: "Polygon" as const, coordinates: [ring(-71.1, 42.3, -71.0, 42.4), ring(-71.06, 42.34, -71.04, 42.36)] };
    expect(distanceToEdge(donut, -71.0605, 42.35)).toBeLessThan(50);
  });
});
