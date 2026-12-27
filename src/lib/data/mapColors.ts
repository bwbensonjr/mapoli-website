// Map colors: a coloring of a layer in which areas that share a border never
// share a color, like tmap's MAP_COLORS. The colors carry no meaning.
import { neighbors } from "topojson-client";
import type { GeometryObject } from "topojson-specification";
import type { TopologyFile } from "./types";

/**
 * Coloring with DSatur: repeatedly color the area with the most differently
 * colored neighbors, breaking ties by the most neighbors and then by the
 * identifier, and give it the lowest color its neighbors do not use. The
 * order depends only on the shapes, so the same layer always gets the same
 * colors. Returns each area's color index, from 0.
 */
export function colorTopology(topology: TopologyFile, object: string): Map<string, number> {
  const geometries = (topology.objects[object]?.geometries ?? []) as unknown as GeometryObject[];
  const ids = geometries.map((g) => String(g.id ?? ""));
  return colorGraph(ids, neighbors(geometries));
}

export function colorGraph(ids: readonly string[], adjacent: readonly number[][]): Map<string, number> {
  const n = ids.length;
  const color = new Array<number>(n).fill(-1);
  const used = Array.from({ length: n }, () => new Set<number>());
  for (let step = 0; step < n; step++) {
    let pick = -1;
    for (let i = 0; i < n; i++) {
      if (color[i] !== -1) continue;
      if (pick === -1 || before(i, pick)) pick = i;
    }
    let c = 0;
    while (used[pick].has(c)) c++;
    color[pick] = c;
    for (const j of adjacent[pick]) used[j].add(c);
  }
  return new Map(ids.map((id, i) => [id, color[i]]));

  function before(a: number, b: number): boolean {
    if (used[a].size !== used[b].size) return used[a].size > used[b].size;
    if (adjacent[a].length !== adjacent[b].length) return adjacent[a].length > adjacent[b].length;
    return ids[a] < ids[b];
  }
}
