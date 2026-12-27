import pytest
import synthetic

from mapoli_data.overlaps import LAYER_PAIRS, check_shares, compute_overlaps


@pytest.fixture
def overlaps():
    return {(p["a_layer"], p["b_layer"]): p["rows"] for p in compute_overlaps(synthetic.pieces())}


def test_ten_layer_pairs():
    assert len(LAYER_PAIRS) == 10


def test_town_and_state_rep_shares_match_hand_computation(overlaps):
    rows = {(r["a"], r["b"]): r for r in overlaps[("city-town", "state-rep")]}
    alpha = rows[("city-town/alpha", "state-rep/first-fixture")]
    assert alpha["precincts"] == 2
    assert alpha["population"] == 4000
    assert alpha["share_of_a"] == 1.0
    assert alpha["share_of_b"] == pytest.approx(4000 / 6000)
    assert alpha["a_within_b"] is True and alpha["b_within_a"] is False

    beta_first = rows[("city-town/beta", "state-rep/first-fixture")]
    assert beta_first["share_of_a"] == 0.5
    assert beta_first["share_of_b"] == pytest.approx(2000 / 6000)
    assert beta_first["a_within_b"] is False

    beta_second = rows[("city-town/beta", "state-rep/second-fixture")]
    assert beta_second["share_of_b"] == pytest.approx(2000 / 2500)

    gamma = rows[("city-town/gamma", "state-rep/second-fixture")]
    assert gamma["share_of_a"] == 1.0
    assert gamma["share_of_b"] == pytest.approx(500 / 2500)
    assert gamma["a_within_b"] is True
    assert len(rows) == 4


def test_containment_comes_from_membership(overlaps):
    rows = {(r["a"], r["b"]): r for r in overlaps[("state-rep", "state-senate")]}
    second_in_test = rows[("state-rep/second-fixture", "state-senate/test")]
    assert second_in_test["b_within_a"] is True
    assert second_in_test["a_within_b"] is False


def test_shares_total_one_hundred_percent():
    errors = []
    check_shares(compute_overlaps(synthetic.pieces()), errors)
    assert errors == []


def test_shares_that_do_not_add_up_fail():
    pairs = compute_overlaps(synthetic.pieces())
    town_rep = next(p for p in pairs if (p["a_layer"], p["b_layer"]) == ("city-town", "state-rep"))
    town_rep["rows"] = [
        r
        for r in town_rep["rows"]
        if r["b"] != "state-rep/second-fixture" or r["a"] != "city-town/beta"
    ]
    errors = []
    check_shares(pairs, errors)
    assert any("city-town/beta" in e and "state-rep" in e for e in errors)
