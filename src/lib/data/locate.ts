// Which features of each layer contain a point, read from the same shapes the
// map draws, so the answer always agrees with the map.
//
// "Near a boundary" means near another feature of the same layer: a house on
// the coast is near the edge of its town but not near another town.
import type { MultiPolygon, Polygon, Position } from "geojson";
import { OFFICE_IDS, type LayerId, type OfficeId } from "../layers";
import { geometryBounds, pointInGeometry, type AreaFeature, type GeometryIndex } from "./geo";

/** Within this many meters of a neighboring feature, the point is near a boundary. */
export const NEAR_BOUNDARY_METERS = 75;

const METERS_PER_DEGREE = 111_320;

export interface PointLocation {
  town: AreaFeature;
  /** The district of each office that contains the point. */
  districts: Partial<Record<OfficeId, AreaFeature>>;
  /** The layers, among the town and the offices, where the point is near a boundary. */
  near: LayerId[];
}

const boxes = new WeakMap<AreaFeature, [number, number, number, number]>();

function box(feature: AreaFeature): [number, number, number, number] {
  let b = boxes.get(feature);
  if (!b) {
    b = geometryBounds(feature.geometry);
    boxes.set(feature, b);
  }
  return b;
}

function inBox(b: [number, number, number, number], lng: number, lat: number, margin = 0): boolean {
  return lng >= b[0] - margin && lng <= b[2] + margin && lat >= b[1] - margin && lat <= b[3] + margin;
}

/** The feature that contains the point, if any. */
export function featureAt(features: readonly AreaFeature[], lng: number, lat: number): AreaFeature | undefined {
  return features.find((f) => inBox(box(f), lng, lat) && pointInGeometry(lng, lat, f.geometry));
}

/** Distance in meters from the point to the nearest edge of a shape. */
export function distanceToEdge(geometry: Polygon | MultiPolygon, lng: number, lat: number): number {
  // Equirectangular projection centered on the point: plenty at this scale.
  const kx = Math.cos((lat * Math.PI) / 180) * METERS_PER_DEGREE;
  const ky = METERS_PER_DEGREE;
  const polygons = geometry.type === "Polygon" ? [geometry.coordinates] : geometry.coordinates;
  let best = Infinity;
  for (const rings of polygons) {
    for (const ring of rings) best = Math.min(best, ringDistance(ring, lng, lat, kx, ky));
  }
  return best;
}

function ringDistance(ring: Position[], lng: number, lat: number, kx: number, ky: number): number {
  let best = Infinity;
  for (let i = 1; i < ring.length; i++) {
    const ax = (ring[i - 1][0] - lng) * kx;
    const ay = (ring[i - 1][1] - lat) * ky;
    const bx = (ring[i][0] - lng) * kx;
    const by = (ring[i][1] - lat) * ky;
    const dx = bx - ax;
    const dy = by - ay;
    const length2 = dx * dx + dy * dy;
    const t = length2 === 0 ? 0 : Math.max(0, Math.min(1, -(ax * dx + ay * dy) / length2));
    best = Math.min(best, Math.hypot(ax + t * dx, ay + t * dy));
  }
  return best;
}

/** Whether another feature of the layer lies within `meters` of the point. */
export function nearOtherFeature(
  features: readonly AreaFeature[],
  containing: AreaFeature,
  lng: number,
  lat: number,
  meters = NEAR_BOUNDARY_METERS,
): boolean {
  // A margin in degrees that covers `meters` in longitude at this latitude.
  const margin = meters / (Math.cos((lat * Math.PI) / 180) * METERS_PER_DEGREE);
  return features.some(
    (f) => f !== containing && inBox(box(f), lng, lat, margin) && distanceToEdge(f.geometry, lng, lat) < meters,
  );
}

/**
 * The town and districts that contain a point, or null when the point is in
 * no city or town. Precincts are located separately, once their shapes load.
 */
export function locate(geometry: GeometryIndex, lng: number, lat: number): PointLocation | null {
  const towns = geometry.layer("city-town") ?? [];
  const town = featureAt(towns, lng, lat);
  if (!town) return null;
  const near: LayerId[] = [];
  if (nearOtherFeature(towns, town, lng, lat)) near.push("city-town");
  const districts: Partial<Record<OfficeId, AreaFeature>> = {};
  for (const office of OFFICE_IDS) {
    const features = geometry.layer(office) ?? [];
    const district = featureAt(features, lng, lat);
    if (!district) continue;
    districts[office] = district;
    if (nearOtherFeature(features, district, lng, lat)) near.push(office);
  }
  return { town, districts, near };
}
