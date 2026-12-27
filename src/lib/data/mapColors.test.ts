import { existsSync, readFileSync } from "node:fs";
import { neighbors } from "topojson-client";
import type { GeometryObject } from "topojson-specification";
import { describe, expect, test } from "vitest";
import { LAYERS } from "../layers";
import { MAP_COLORS } from "../shading";
import { colorTopology } from "./mapColors";
import type { TopologyFile } from "./types";

// A hub ringed by five areas: the odd ring needs three colors and the hub a
// fourth. Arc i is the spoke from the hub to rim area i; arc 5 + i is the
// border between rim areas i and i + 1. neighbors() reads only the shared
// arc indexes, so the arcs need no coordinates.
function wheel(order: number[] = [0, 1, 2, 3, 4, 5]): TopologyFile {
  const rim = [0, 1, 2, 3, 4].map((i) => ({
    type: "Polygon",
    id: `state-rep/rim-${i}`,
    arcs: [[i, 5 + i, ~((i + 1) % 5), ~(5 + ((i + 4) % 5))]],
  }));
  const hub = { type: "Polygon", id: "state-rep/hub", arcs: [[0, 1, 2, 3, 4].map((i) => ~i)] };
  const geometries = [...rim, hub];
  return {
    type: "Topology",
    arcs: Array.from({ length: 10 }, () => [
      [0, 0],
      [1, 1],
    ]),
    transform: { scale: [1, 1], translate: [0, 0] },
    objects: {
      "state-rep": { type: "GeometryCollection", geometries: order.map((i) => geometries[i]) },
    },
  } as unknown as TopologyFile;
}

function conflicts(topology: TopologyFile, layer: string, colors: Map<string, number>): string[] {
  const geometries = (topology.objects[layer]?.geometries ?? []) as unknown as GeometryObject[];
  const found: string[] = [];
  neighbors(geometries).forEach((adjacent, i) => {
    for (const j of adjacent) {
      const [a, b] = [String(geometries[i].id), String(geometries[j].id)];
      if (colors.get(a) === colors.get(b)) found.push(`${a} ${b}`);
    }
  });
  return found;
}

describe("map colors", () => {
  test("neighbors never share a color", () => {
    const topology = wheel();
    const colors = colorTopology(topology, "state-rep");
    expect(colors.size).toBe(6);
    expect(conflicts(topology, "state-rep", colors)).toEqual([]);
    expect(new Set(colors.values()).size).toBe(4);
  });

  test("the same shapes always get the same colors, in any order", () => {
    const first = colorTopology(wheel(), "state-rep");
    expect(colorTopology(wheel(), "state-rep")).toEqual(first);
    expect(colorTopology(wheel([5, 3, 1, 4, 0, 2]), "state-rep")).toEqual(first);
  });

  test("a missing layer has no colors", () => {
    expect(colorTopology(wheel(), "us-house").size).toBe(0);
  });

  // The published layers, when a local build has written them.
  const boundaries = "public/data/boundaries.topojson";
  const precincts = "public/data/precincts.topojson";
  test.skipIf(!existsSync(boundaries) || !existsSync(precincts))(
    "every published layer fits the palette with no neighbors alike",
    () => {
      for (const layer of LAYERS) {
        const file = layer === "precinct" ? precincts : boundaries;
        const topology = JSON.parse(readFileSync(file, "utf8")) as TopologyFile;
        const colors = colorTopology(topology, layer);
        expect(colors.size, layer).toBeGreaterThan(0);
        expect(conflicts(topology, layer, colors), layer).toEqual([]);
        expect(Math.max(...colors.values()), layer).toBeLessThan(MAP_COLORS.length);
      }
    },
  );
});
