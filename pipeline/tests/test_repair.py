"""Overlap and outer-crack repairs on small hand-made mosaics (meters)."""

import geopandas as gpd
import pytest
from shapely.geometry import Polygon, box

from mapoli_data.repair import (
    close_outer_cracks,
    repair_pieces,
    resolve_overlaps,
    trim_fingers,
)


def test_thin_strip_over_neighbors_goes_to_them():
    # a and b share the border x=100; c has a 4 m strip lying over that border.
    a = box(0, 0, 100, 100)
    b = box(100, 0, 200, 100)
    c = Polygon([(0, 100), (200, 100), (200, 200), (0, 200), (0, 100)]).union(box(98, 20, 102, 100))
    shapes = [a, b, c]
    resolve_overlaps(shapes)
    assert shapes[0].area == pytest.approx(a.area)
    assert shapes[1].area == pytest.approx(b.area)
    assert shapes[2].area == pytest.approx(200 * 100)
    assert shapes[2].intersection(shapes[0]).area == pytest.approx(0)


def test_band_both_borders_claim_goes_to_the_larger_piece():
    small = box(0, 0, 101, 100)
    large = box(99, 0, 300, 100)
    shapes = [small, large]
    resolve_overlaps(shapes)
    assert shapes[1].area == pytest.approx(large.area)
    assert shapes[0].area == pytest.approx(99 * 100)


def test_cut_off_blob_is_dropped():
    # c reaches a 20 m blob inside a through a strip over a; losing the strip
    # would leave the blob as an enclave, so it goes too.
    a = box(0, 0, 100, 100)
    strip = box(48, 50, 52, 100)
    blob = box(40, 30, 60, 50)
    c = box(0, 100, 100, 200).union(strip).union(blob)
    shapes = [a, c]
    resolve_overlaps(shapes)
    assert shapes[1].geom_type == "Polygon"
    assert shapes[1].area == pytest.approx(100 * 100)


def test_inland_strip_between_neighbors_is_trimmed():
    # c runs an 8 m strip 300 m down between a and b, which stop 8 m apart.
    a = box(0, 0, 196, 300)
    b = box(204, 0, 400, 300)
    c = box(0, 300, 400, 500).union(box(196, 0, 204, 300))
    shapes = [a, b, c]
    assert trim_fingers(shapes) == 1
    assert shapes[2].intersection(box(196, 0, 204, 290)).area == pytest.approx(0)
    assert shapes[2].area == pytest.approx(400 * 200, rel=0.01)


def test_coastal_strip_is_kept():
    # A spit 8 m wide reaching into open water is the real outline.
    land = box(0, 0, 400, 200).union(box(196, 200, 204, 500))
    neighbor = box(400, 0, 600, 200)
    shapes = [land, neighbor]
    assert trim_fingers(shapes) == 0
    assert shapes[0].equals(land)


def test_outer_crack_is_split_among_the_pieces_along_it():
    # Three pieces along a coast at y=0; a 2 m crack runs inland from the coast
    # between a and the pair b, c, which meet at y=150.
    a = box(0, 0, 99, 300)
    b = box(101, 0, 300, 150)
    c = box(101, 150, 300, 300).union(box(99, 300, 300, 400)).union(box(0, 300, 99, 400))
    shapes = [a, b, c]
    filled = close_outer_cracks(shapes)
    assert filled == 1
    # The crack is gone and no piece reaches past the crack's middle line.
    gap = box(99, 0, 101, 300)
    assert sum(s.intersection(gap).area for s in shapes) == pytest.approx(gap.area, rel=0.02)
    assert shapes[0].bounds[2] <= 100.5
    assert shapes[1].bounds[0] >= 99.5
    assert shapes[2].intersection(box(99, 0, 101, 140)).area == pytest.approx(0, abs=5)


def test_notch_in_one_piece_is_left_alone():
    notched = box(0, 0, 200, 200).difference(box(99, 0, 101, 150))
    neighbor = box(200, 0, 300, 200)
    shapes = [notched, neighbor]
    assert close_outer_cracks(shapes) == 0
    assert shapes[0].equals(notched)


def test_repair_pieces_keeps_crs_and_rows():
    pieces = gpd.GeoDataFrame(
        {"id": ["a", "b"]},
        geometry=[box(0, 0, 101, 100), box(99, 0, 300, 100)],
        crs="EPSG:26986",
    )
    repaired = repair_pieces(pieces)
    assert repaired.crs == pieces.crs
    assert list(repaired["id"]) == ["a", "b"]
    assert repaired.geometry.iloc[0].intersection(repaired.geometry.iloc[1]).area == 0
