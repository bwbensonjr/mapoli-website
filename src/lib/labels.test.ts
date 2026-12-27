import { describe, expect, test } from "vitest";
import type { Polygon } from "geojson";
import { geometryBounds, pointInGeometry } from "./data/geo";
import { boxAround, boxProbes, overlaps, placeLabels, type LabelCandidate } from "./labels";

const square: Polygon = {
  type: "Polygon",
  coordinates: [
    [
      [0, 0],
      [10, 0],
      [10, 10],
      [0, 10],
      [0, 0],
    ],
    [
      [4, 4],
      [6, 4],
      [6, 6],
      [4, 6],
      [4, 4],
    ],
  ],
};

describe("point in polygon", () => {
  test("counts holes", () => {
    expect(pointInGeometry(1, 1, square)).toBe(true);
    expect(pointInGeometry(5, 5, square)).toBe(false);
    expect(pointInGeometry(11, 5, square)).toBe(false);
    expect(geometryBounds(square)).toEqual([0, 0, 10, 10]);
  });

  test("checks every polygon of a multipolygon", () => {
    const multi = {
      type: "MultiPolygon" as const,
      coordinates: [square.coordinates, [[[20, 20], [30, 20], [30, 30], [20, 20]]]],
    };
    expect(pointInGeometry(28, 22, multi)).toBe(true);
    expect(pointInGeometry(15, 15, multi)).toBe(false);
  });
});

describe("label placement", () => {
  const candidate = (name: string, x: number, y: number, priority: number): LabelCandidate<string> => ({
    item: name,
    x,
    y,
    width: 40,
    height: 14,
    featureWidth: 200,
    featureHeight: 200,
    priority,
  });
  const viewport = { width: 500, height: 500 };

  test("drops labels that overlap a larger feature's label", () => {
    // "small" fits only where its box still covers its own point, which is always under "large".
    const covers = (item: string, box: { x0: number; y0: number; x1: number; y1: number }) =>
      item !== "small" || (box.x0 <= 110 && box.x1 >= 110 && box.y0 <= 102 && box.y1 >= 102);
    const placed = placeLabels(
      [candidate("small", 110, 102, 1), candidate("large", 100, 100, 9), candidate("far", 300, 300, 5)],
      viewport,
      covers,
    );
    expect(placed.map((p) => p.item)).toEqual(["large", "far"]);
    const moved = placeLabels([candidate("small", 110, 102, 1), candidate("large", 100, 100, 9)], viewport, () => true);
    expect(moved.map((p) => [p.item, p.box.y0])).toEqual([
      ["large", 93],
      ["small", 109],
    ]);
  });

  test("drops labels that do not fit inside their feature or the viewport", () => {
    const tiny = { ...candidate("tiny", 50, 50, 3), featureWidth: 30 };
    const edge = candidate("edge", -15, 250, 2);
    const outside = candidate("outside", 250, 250, 1);
    const placed = placeLabels([tiny, edge, outside], viewport, (item) => item !== "outside");
    expect(placed).toEqual([]);
  });

  test("shifts a label off its point when that is the only way it fits", () => {
    // The feature spans x 60 to 130, so a 40-wide label centered at 120 must move left.
    const fits = (_: string, box: { x0: number; x1: number }) => box.x0 >= 60 && box.x1 <= 130;
    const placed = placeLabels([candidate("shifted", 120, 100, 1)], viewport, fits);
    expect(placed).toHaveLength(1);
    expect(placed[0].box).toEqual({ x0: 90, y0: 93, x1: 130, y1: 107 });
  });

  test("avoids blocked areas", () => {
    const blocked = [{ x0: 0, y0: 400, x1: 200, y1: 500 }];
    expect(placeLabels([candidate("under", 100, 450, 1)], viewport, () => true, blocked)).toEqual([]);
  });

  test("boxes and probes", () => {
    const box = boxAround(100, 50, 40, 10);
    expect(box).toEqual({ x0: 80, y0: 45, x1: 120, y1: 55 });
    expect(boxProbes(box)).toHaveLength(8);
    expect(overlaps(box, boxAround(150, 50, 40, 10))).toBe(false);
    expect(overlaps(box, boxAround(130, 50, 40, 10))).toBe(true);
  });
});
