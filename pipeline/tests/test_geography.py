import pytest
import synthetic
from shapely.geometry import Point

from mapoli_data.gaps import Gap, GapTracker
from mapoli_data.geography import SimplifySettings, build_topology, check_areas, check_coverage
from mapoli_data.topology import Topology, check_features, check_shared_vertices


@pytest.fixture(scope="module")
def topology_files(tmp_path_factory):
    out = tmp_path_factory.mktemp("topology")
    return build_topology(synthetic.pieces(), out, SimplifySettings(retain_percent=30))


def test_coverage_passes_for_complete_assignments():
    errors = []
    check_coverage(synthetic.pieces(), synthetic.EXPECTED, errors)
    assert errors == []


def test_a_piece_without_a_senate_district_fails():
    pieces = synthetic.pieces()
    pieces.loc[pieces["id"] == "precinct/beta-1-2", "state_senate_id"] = None
    errors = []
    check_coverage(pieces, synthetic.EXPECTED, errors)
    assert errors == ["coverage: precinct/beta-1-2 has no state-senate feature"]


def test_a_district_without_pieces_fails():
    expected = {k: set(v) for k, v in synthetic.EXPECTED.items()}
    expected["state-rep"].add("state-rep/third-fixture")
    errors = []
    check_coverage(synthetic.pieces(), expected, errors)
    assert errors == ["coverage: state-rep/third-fixture contains no precinct pieces"]


def test_layers_have_the_expected_features(topology_files):
    errors = []
    for name, path in topology_files.items():
        check_features(Topology.read(path), name, synthetic.EXPECTED, errors)
    assert errors == []
    boundaries = Topology.read(topology_files["boundaries.topojson"])
    assert boundaries.layers() == sorted(
        ["city-town", "state-rep", "state-senate", "gov-council", "us-house"]
    )
    assert Topology.read(topology_files["precincts.topojson"]).layers() == ["precinct"]


def test_every_boundary_vertex_is_a_precinct_vertex(topology_files):
    errors = []
    check_shared_vertices(
        Topology.read(topology_files["boundaries.topojson"]),
        Topology.read(topology_files["precincts.topojson"]),
        errors,
    )
    assert errors == []


def test_label_point_of_a_concave_piece_is_inside(topology_files):
    precincts = {
        f.id: f for f in Topology.read(topology_files["precincts.topojson"]).features("precinct")
    }
    gamma = precincts["precinct/gamma-1"]
    assert not gamma.shape.contains(gamma.shape.centroid)
    assert gamma.shape.contains(Point(gamma.label))


def test_area_check_reports_listed_gaps_and_fails_on_others():
    gaps = GapTracker(
        [
            Gap(
                id="chelmsford-5a-5b",
                kind="area-mismatch",
                records=("state-rep/second-middlesex", "state-rep/sixteenth-middlesex"),
                treatment="accept",
                reason="swapped",
            )
        ]
    )
    derived = {
        "state-rep": {
            "state-rep/second-middlesex": 97.0,
            "state-rep/sixteenth-middlesex": 113.0,
            "state-rep/tenth-suffolk": 100.5,
            "state-rep/first-suffolk": 106.0,
        },
        "state-senate": {},
        "gov-council": {},
        "us-house": {},
    }
    official = {k: 100.0 for k in derived["state-rep"]}
    errors = []
    outside = check_areas(derived, official, gaps, errors)
    assert [o["district"] for o in outside] == [
        "state-rep/first-suffolk",
        "state-rep/second-middlesex",
        "state-rep/sixteenth-middlesex",
    ]
    assert len(errors) == 1 and errors[0].startswith("area check: state-rep/first-suffolk")
    assert set(gaps.applied["chelmsford-5a-5b"]) == {
        "state-rep/second-middlesex",
        "state-rep/sixteenth-middlesex",
    }
