// Greedy label placement. Each candidate starts on its feature's published
// label point and may shift a little from it, since that point is not always
// centered across the feature's width. A label is kept only if its box lies
// inside the feature, inside the viewport, and clear of the labels already
// placed. Candidates are tried largest feature first.

export interface Box {
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export interface LabelCandidate<T> {
  item: T;
  /** Label point in screen pixels. */
  x: number;
  y: number;
  width: number;
  height: number;
  /** The feature's size on screen in pixels, used to skip labels that cannot fit. */
  featureWidth: number;
  featureHeight: number;
  /** Larger values are placed first. */
  priority: number;
}

export interface PlacedLabel<T> {
  item: T;
  box: Box;
}

export function boxAround(x: number, y: number, width: number, height: number): Box {
  return { x0: x - width / 2, y0: y - height / 2, x1: x + width / 2, y1: y + height / 2 };
}

export function overlaps(a: Box, b: Box, gap = 2): boolean {
  return a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.y0 < b.y1 + gap && b.y0 < a.y1 + gap;
}

/** The corners and edge midpoints of a box, which must all be inside the feature. */
export function boxProbes(box: Box): [number, number][] {
  const mx = (box.x0 + box.x1) / 2;
  const my = (box.y0 + box.y1) / 2;
  return [
    [box.x0, box.y0],
    [mx, box.y0],
    [box.x1, box.y0],
    [box.x1, my],
    [box.x1, box.y1],
    [mx, box.y1],
    [box.x0, box.y1],
    [box.x0, my],
  ];
}

/** Shifts from the label point to try, as fractions of the label's width and height. */
export const OFFSETS: readonly [number, number][] = [
  [0, 0],
  [-0.25, 0],
  [0.25, 0],
  [0, -1],
  [0, 1],
  [-0.5, 0],
  [0.5, 0],
  [-0.25, -1],
  [0.25, -1],
  [-0.25, 1],
  [0.25, 1],
];

export function placeLabels<T>(
  candidates: LabelCandidate<T>[],
  viewport: { width: number; height: number },
  fits: (item: T, box: Box) => boolean,
  /** Areas already covered, such as the legend. */
  blocked: Box[] = [],
): PlacedLabel<T>[] {
  const placed: PlacedLabel<T>[] = [];
  const ordered = [...candidates].sort((a, b) => b.priority - a.priority);
  for (const c of ordered) {
    if (c.featureWidth < c.width || c.featureHeight < c.height) continue;
    for (const [fx, fy] of OFFSETS) {
      const box = boxAround(c.x + fx * c.width, c.y + fy * c.height, c.width, c.height);
      if (box.x0 < 0 || box.y0 < 0 || box.x1 > viewport.width || box.y1 > viewport.height) continue;
      if (placed.some((p) => overlaps(p.box, box)) || blocked.some((b) => overlaps(b, box))) continue;
      if (!fits(c.item, box)) continue;
      placed.push({ item: c.item, box });
      break;
    }
  }
  return placed;
}
