// GeoJSON features for each layer, converted from TopoJSON once and cached.
import type { Feature, MultiPolygon, Polygon, Position } from "geojson";
import { feature } from "topojson-client";
import type { GeometryCollection, Topology } from "topojson-specification";
import type { LayerId } from "../layers";
import { colorTopology } from "./mapColors";
import type { TopologyFile } from "./types";

export interface AreaProperties {
  /** Longitude and latitude of the published label point. */
  lx: number;
  ly: number;
}

export type AreaFeature = Feature<Polygon | MultiPolygon, AreaProperties> & { id: string };

export function toFeatures(topology: TopologyFile, layer: LayerId): AreaFeature[] {
  const object = topology.objects[layer];
  if (!object) return [];
  const collection = feature(
    topology as unknown as Topology,
    object as unknown as GeometryCollection<AreaProperties>,
  );
  return collection.features as AreaFeature[];
}

export class GeometryIndex {
  #layers = new Map<LayerId, AreaFeature[]>();
  #byId = new Map<string, AreaFeature>();
  #boundaries: TopologyFile;
  #precincts: TopologyFile | null = null;
  #colors = new Map<LayerId, Map<string, number>>();

  constructor(boundaries: TopologyFile) {
    this.#boundaries = boundaries;
  }

  /** The features of a layer, or null for precincts until their shapes are added. */
  layer(layer: LayerId): AreaFeature[] | null {
    let features = this.#layers.get(layer);
    if (!features) {
      if (layer === "precinct") return null;
      features = toFeatures(this.#boundaries, layer);
      this.#store(layer, features);
    }
    return features;
  }

  addPrecincts(topology: TopologyFile): AreaFeature[] {
    this.#precincts = topology;
    const features = toFeatures(topology, "precinct");
    this.#store("precinct", features);
    return features;
  }

  /**
   * Each area's map color index, where neighbors never share one; null for
   * precincts until their shapes are added. Computed once per layer.
   */
  colors(layer: LayerId): Map<string, number> | null {
    let colors = this.#colors.get(layer);
    if (!colors) {
      const topology = layer === "precinct" ? this.#precincts : this.#boundaries;
      if (!topology) return null;
      colors = colorTopology(topology, layer);
      this.#colors.set(layer, colors);
    }
    return colors;
  }

  /** A feature by identifier, from any layer converted so far. */
  feature(id: string): AreaFeature | undefined {
    const layer = id.split("/", 1)[0] as LayerId;
    if (layer !== "precinct") this.layer(layer);
    return this.#byId.get(id);
  }

  #store(layer: LayerId, features: AreaFeature[]): void {
    this.#layers.set(layer, features);
    for (const f of features) this.#byId.set(f.id, f);
  }
}

/** Whether a longitude and latitude lies inside a polygon, counting holes. */
export function pointInGeometry(lng: number, lat: number, geometry: Polygon | MultiPolygon): boolean {
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  return polygons.some((rings) => {
    if (!rings.length || !pointInRing(lng, lat, rings[0])) return false;
    return !rings.slice(1).some((hole) => pointInRing(lng, lat, hole));
  });
}

function pointInRing(x: number, y: number, ring: Position[]): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) inside = !inside;
  }
  return inside;
}

/** [west, south, east, north] of a geometry. */
export function geometryBounds(geometry: Polygon | MultiPolygon): [number, number, number, number] {
  let west = Infinity;
  let south = Infinity;
  let east = -Infinity;
  let north = -Infinity;
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  for (const rings of polygons) {
    for (const [x, y] of rings[0] ?? []) {
      if (x < west) west = x;
      if (x > east) east = x;
      if (y < south) south = y;
      if (y > north) north = y;
    }
  }
  return [west, south, east, north];
}
