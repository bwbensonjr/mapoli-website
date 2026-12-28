"""Geography checks against the published ma-election-db (marked live)."""

import pytest

from mapoli_data import geography as G
from mapoli_data.overlaps import check_shares, compute_overlaps
from mapoli_data.topology import Topology, check_features, check_shared_vertices

pytestmark = pytest.mark.live


@pytest.fixture(scope="module")
def live_topology(live_pieces, tmp_path_factory):
    return G.build_topology(live_pieces, tmp_path_factory.mktemp("live-topology"))


def test_pieces_exclude_boston_6_12a(live_pieces, live_gaps):
    assert len(live_pieces) == 2382
    assert "precinct/boston-6-12a" not in set(live_pieces["id"])
    assert "precinct/boston-6-12a" in live_gaps.applied["boston-6-12a"]
    for column in G.LAYER_COLUMNS.values():
        assert live_pieces[column].notna().all(), column


def test_coverage_and_areas(live_inputs, live_pieces, live_gaps):
    errors = []
    expected = G.expected_features(live_inputs)
    G.check_coverage(live_pieces, expected, errors)
    outside = G.check_areas(
        G.dissolved_areas(live_pieces), G.official_areas(live_inputs), live_gaps, errors
    )
    assert errors == []
    assert outside == []


def test_feature_counts_and_labels(live_inputs, live_pieces, live_topology):
    boundaries = Topology.read(live_topology["boundaries.topojson"])
    precincts = Topology.read(live_topology["precincts.topojson"])
    counts = {layer: len(boundaries.features(layer)) for layer in boundaries.layers()}
    assert counts == {
        "city-town": 351,
        "state-rep": 160,
        "state-senate": 40,
        "gov-council": 8,
        "us-house": 9,
    }
    assert len(precincts.features("precinct")) == 2382
    expected = G.expected_features(live_inputs)
    expected["precinct"] = set(live_pieces["id"])
    errors = []
    check_features(boundaries, "boundaries.topojson", expected, errors)
    check_features(precincts, "precincts.topojson", expected, errors)
    check_shared_vertices(boundaries, precincts, errors)
    assert errors == []


def test_boston_state_rep_overlaps(live_pieces):
    pairs = compute_overlaps(G.membership(live_pieces))
    errors = []
    check_shares(pairs, errors)
    assert errors == []
    town_rep = next(p for p in pairs if (p["a_layer"], p["b_layer"]) == ("city-town", "state-rep"))
    boston = [r for r in town_rep["rows"] if r["a"] == "city-town/boston"]
    assert len(boston) == 16
    assert sum(r["share_of_a"] for r in boston) == pytest.approx(1.0)


def _stray_lines(shape) -> list[str]:
    """Thin strips of another feature (or of nothing) reaching into a district.

    A notch narrower than 8 m and longer than 300 m, or any hole narrower
    than 12 m, is drawn on the map as a stray line inside the district.
    """
    import shapely
    from shapely.geometry import Polygon

    found = []
    notches = shape.buffer(30).buffer(-30).difference(shape)
    for notch in shapely.get_parts(notches):
        if notch.area > 1500 and 2 * notch.area / notch.length < 8 and notch.length / 2 > 300:
            found.append(f"notch {notch.length / 2:.0f} m long")
    for part in shapely.get_parts(shape):
        for ring in getattr(part, "interiors", []):
            hole = Polygon(ring)
            if 2 * hole.area / hole.length < 12:
                found.append(f"hole of {hole.area:.0f} m2")
    return found


def test_districts_have_no_stray_lines(live_topology):
    import geopandas as gpd

    boundaries = Topology.read(live_topology["boundaries.topojson"])
    problems = []
    for layer in boundaries.layers():
        features = boundaries.features(layer)
        shapes = gpd.GeoSeries([f.shape for f in features], crs="EPSG:4326").to_crs("EPSG:26986")
        for feature, shape in zip(features, shapes, strict=True):
            problems += [f"{feature.id}: {p}" for p in _stray_lines(shape)]
    assert problems == []
