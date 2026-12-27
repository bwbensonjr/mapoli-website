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
