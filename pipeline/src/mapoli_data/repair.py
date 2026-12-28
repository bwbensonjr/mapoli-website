"""Repairs to the precinct mosaic that mapshaper's -clean cannot make well.

The source precincts overlap and leave cracks along their shared borders.
mapshaper's -clean resolves both, but by rules that ignore shape: an overlap
goes to the larger (or smaller) polygon, and a crack that opens onto the
outside of the mosaic stays open unless its mouth is narrow. Either can leave
a thin strip of one district lying inside another, which the map draws as a
stray line. These repairs run first, on the unsimplified pieces, in meters.
Interior cracks are left to mapshaper (see `build_topology`).
"""

import geopandas as gpd
import numpy as np
import shapely
from shapely.geometry import MultiPolygon, Polygon
from shapely.geometry.base import BaseGeometry

FALLBACK_METRIC_CRS = "EPSG:5070"

# An overlap goes to the piece whose body covers it: the piece with its
# strips narrower than twice this radius taken off (a morphological opening).
OVERLAP_OPENING_RADIUS_M = 10.0
# Overlaps and leftover parts smaller than this are ignored.
MIN_AREA_M2 = 1.0
# Parts cut off from a piece by losing an overlap are dropped below this size.
FRAGMENT_MAX_AREA_M2 = 10_000.0
# A strip of a piece narrower than 2 * FINGER_RADIUS_M and longer than
# FINGER_MIN_LENGTH_M, with at most FINGER_MAX_OUTSIDE of its outline on the
# coast or the state line, is a digitizing error and is trimmed.
FINGER_RADIUS_M = 6.0
FINGER_MIN_LENGTH_M = 200.0
FINGER_MAX_OUTSIDE = 0.1
# Cracks that open onto the outside are found by closing the mosaic's outline
# with this radius; a crack is a closed-off part narrower than CRACK_MAX_WIDTH_M
# (2 * area / perimeter) and longer than CRACK_MIN_LENGTH_M that borders two or
# more pieces.
CRACK_CLOSE_RADIUS_M = 15.0
CRACK_MAX_WIDTH_M = 12.0
CRACK_MIN_LENGTH_M = 100.0
# Spacing of the edge points that split a crack among its neighbors.
CRACK_SAMPLE_STEP_M = 5.0


def _polygonal(geometry: BaseGeometry, min_area: float = MIN_AREA_M2) -> BaseGeometry:
    """The valid polygon parts of a geometry, without parts smaller than min_area."""
    if not geometry.is_valid:
        geometry = shapely.make_valid(geometry)
    parts = [p for p in shapely.get_parts(geometry) if isinstance(p, Polygon)]
    multi = [p for p in parts if p.area >= min_area]
    if not multi:
        return Polygon()
    return multi[0] if len(multi) == 1 else MultiPolygon(multi)


def resolve_overlaps(shapes: list[BaseGeometry], radius: float = OVERLAP_OPENING_RADIUS_M) -> int:
    """Give each overlap between two pieces to one of them, in place.

    The overlap goes to the piece whose body covers more of it, where a
    piece's body is the piece without its strips narrower than 2 * `radius`.
    A thin strip of one precinct lying over its neighbors is not part of its
    body, so it goes to the neighbors. Where both bodies cover it (two borders
    that both claim a narrow band), the larger piece keeps it, as mapshaper
    would. Returns the number of overlaps given.
    """
    tree = shapely.STRtree(shapes)
    array = np.array(shapes, dtype=object)
    cores = list(shapely.buffer(shapely.buffer(array, -radius), radius))
    left, right = tree.query(shapes, predicate="intersects")
    lost: dict[int, list[BaseGeometry]] = {}
    for i, j in zip(left.tolist(), right.tolist(), strict=True):
        if i >= j:
            continue
        overlap = _polygonal(shapes[i].intersection(shapes[j]))
        if overlap.is_empty:
            continue
        held_i = overlap.intersection(cores[i]).area
        held_j = overlap.intersection(cores[j]).area
        if abs(held_i - held_j) <= 0.05 * overlap.area:
            loser = j if shapes[i].area >= shapes[j].area else i
        else:
            loser = j if held_i > held_j else i
        lost.setdefault(loser, []).append(overlap)
    for index, overlaps in lost.items():
        before = shapes[index]
        after = _polygonal(before.difference(shapely.union_all(overlaps)))
        shapes[index] = _drop_fragments(after, before)
    return sum(len(v) for v in lost.values())


def _drop_fragments(after: BaseGeometry, before: BaseGeometry) -> BaseGeometry:
    """Drop small parts that losing an overlap or a strip cut off from a piece.

    A thin strip can join little blobs to the piece; once the strip is gone
    they would be enclaves inside another district. The
    space they leave is a gap that mapshaper fills from the pieces around it.
    Parts the piece had before (islands) are kept.
    """
    parts = [p for p in shapely.get_parts(after) if isinstance(p, Polygon)]
    if len(parts) < 2:
        return after
    largest = max(p.area for p in parts)
    original = [p for p in shapely.get_parts(before) if isinstance(p, Polygon)]
    keep = [
        p
        for p in parts
        if p.area >= FRAGMENT_MAX_AREA_M2
        or p.area == largest
        or any(abs(o.area - p.area) <= 0.01 * o.area and o.intersects(p) for o in original)
    ]
    return keep[0] if len(keep) == 1 else MultiPolygon(keep)


def _outline(shapes: list[BaseGeometry]) -> BaseGeometry:
    """The outer boundary of the mosaic (coast and state line), without its holes."""
    union = shapely.union_all(shapes)
    return shapely.union_all(
        [Polygon(p.exterior) for p in shapely.get_parts(union) if isinstance(p, Polygon)]
    )


def trim_fingers(
    shapes: list[BaseGeometry],
    radius: float = FINGER_RADIUS_M,
    min_length: float = FINGER_MIN_LENGTH_M,
    max_outside: float = FINGER_MAX_OUTSIDE,
) -> int:
    """Trim long thin strips of a piece that run inside the mosaic, in place.

    Some precincts carry a strip a few meters wide running between two
    neighbors, where the official district maps have none; once dissolved it
    is a line of one district drawn inside another. A strip along the coast
    or the state line is the real outline and is kept. The space a trimmed
    strip leaves is an interior gap that mapshaper fills from the pieces
    around it. Returns the number of strips trimmed.
    """
    edge = _outline(shapes).boundary
    shapely.prepare(edge)
    trimmed = 0
    for index, shape in enumerate(shapes):
        body = shape.buffer(-radius).buffer(radius)
        strips = []
        for strip in shapely.get_parts(shape.difference(body)):
            if not isinstance(strip, Polygon) or strip.area < MIN_AREA_M2:
                continue
            if 2 * strip.area / strip.length > 2 * radius or strip.length / 2 < min_length:
                continue
            ring = shapely.segmentize(strip.exterior, radius)
            points = shapely.points(shapely.get_coordinates(ring))
            if shapely.dwithin(points, edge, 1.0).mean() > max_outside:
                continue
            strips.append(strip)
        if strips:
            trimmed += len(strips)
            trimmed_shape = _polygonal(shape.difference(shapely.union_all(strips).buffer(0.01)))
            shapes[index] = _drop_fragments(trimmed_shape, shape)
    return trimmed


def _split_among(
    crack: BaseGeometry, neighbors: list[int], shapes: list[BaseGeometry], step: float
) -> dict[int, BaseGeometry]:
    """Split a crack so each point goes to the nearest neighbor (Voronoi of edge points)."""
    reach = crack.buffer(step)
    coords, owners = [], []
    for index in neighbors:
        edge = shapely.segmentize(shapes[index].boundary.intersection(reach), step)
        points = shapely.get_coordinates(edge)
        coords.append(points)
        owners.append(np.full(len(points), index))
    # A vertex shared by two neighbors is equally near both: keep one copy.
    points, first = np.unique(np.concatenate(coords), axis=0, return_index=True)
    labels = np.concatenate(owners)[first]
    if len(points) == 0:
        return {}
    cells = shapely.get_parts(
        shapely.voronoi_polygons(shapely.multipoints(points), extend_to=reach, ordered=True)
    )
    clipped = shapely.intersection(shapely.make_valid(cells), crack)
    parts = {}
    for index in np.unique(labels).tolist():
        part = _polygonal(shapely.union_all(clipped[labels == index]))
        if not part.is_empty:
            parts[index] = part
    return parts


def close_outer_cracks(
    shapes: list[BaseGeometry],
    radius: float = CRACK_CLOSE_RADIUS_M,
    max_width: float = CRACK_MAX_WIDTH_M,
    min_length: float = CRACK_MIN_LENGTH_M,
    step: float = CRACK_SAMPLE_STEP_M,
) -> int:
    """Fill the cracks between pieces that open onto the coast or the state line, in place.

    Each crack is split among the pieces along it, nearest piece first, so no
    piece grows past its own border. A notch in a single piece is its real
    outline and is left alone. Returns the number of cracks filled.
    """
    outline = _outline(shapes)
    closed = outline.buffer(radius).buffer(-radius).difference(outline)
    tree = shapely.STRtree(shapes)
    additions: dict[int, list[BaseGeometry]] = {}
    filled = 0
    for crack in shapely.get_parts(closed):
        if not isinstance(crack, Polygon) or crack.area < MIN_AREA_M2:
            continue
        if 2 * crack.area / crack.length >= max_width or crack.length / 2 < min_length:
            continue
        neighbors = tree.query(crack.buffer(0.5), predicate="intersects").tolist()
        if len(neighbors) < 2:
            continue
        filled += 1
        for index, part in _split_among(crack, neighbors, shapes, step).items():
            additions.setdefault(index, []).append(part)
    for index, parts in additions.items():
        shapes[index] = _polygonal(shapely.union_all([shapes[index], *parts]))
    return filled


def repair_pieces(pieces: gpd.GeoDataFrame) -> gpd.GeoDataFrame:
    """Resolve overlaps, trim stray strips, close outer cracks; returns a copy, same CRS."""
    crs = pieces.crs
    if crs is None:
        raise ValueError("precinct pieces have no CRS")
    metric = crs.is_projected and crs.axis_info[0].unit_name == "metre"
    work = pieces.geometry if metric else pieces.geometry.to_crs(FALLBACK_METRIC_CRS)
    shapes = [_polygonal(s, 0.0) for s in work.values]
    resolve_overlaps(shapes)
    trim_fingers(shapes)
    close_outer_cracks(shapes)
    repaired = gpd.GeoSeries(shapes, index=pieces.index, crs=work.crs)
    pieces = pieces.copy()
    pieces["geometry"] = repaired if metric else repaired.to_crs(crs)
    return pieces
