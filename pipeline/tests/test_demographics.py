"""Demographic measures for districts, towns, and precincts."""

from types import SimpleNamespace

import pytest

from mapoli_data.demographics import (
    district_measures,
    measures,
    missing_measures,
    square_miles,
)

SQ_MILE = 2_589_988.110336


def row(**overrides):
    values = {
        "total_population": 41234.6,
        "median_household_income": 98765.4,
        "median_age": 38.27,
        "below_poverty_pct": 0.08123,
        "ed_college_degree_pct": 0.51234,
        "wwc_pct": 0.21,
        "race_minority_pct": 0.31,
        "race_white_pct": 0.69,
        "race_black_pct": 0.07,
        "race_asian_pct": 0.11,
        "race_hispanic_pct": 0.09,
        "area_m2": 10 * SQ_MILE,
        "density_type": "medium",
    }
    values.update(overrides)
    return SimpleNamespace(**values)


def test_measures_are_rounded():
    out = measures(row(), 10 * SQ_MILE)
    assert out == {
        "population": 41235,
        "area_sq_mi": 10.0,
        "median_household_income": 98765,
        "median_age": 38.3,
        "below_poverty": 0.0812,
        "college_degree": 0.5123,
        "white_working_class": 0.21,
        "minority": 0.31,
        "white": 0.69,
        "black": 0.07,
        "asian": 0.11,
        "hispanic": 0.09,
    }


def test_missing_values_become_explicit_nulls():
    out = measures(row(median_household_income=float("nan"), race_asian_pct=None), SQ_MILE)
    assert missing_measures(out) == []
    assert out["median_household_income"] is None
    assert out["asian"] is None
    empty = measures(None, None)
    assert missing_measures(empty) == []
    assert set(empty.values()) == {None}


def test_only_districts_carry_a_density_type():
    assert district_measures(row())["density_type"] == "medium"
    assert district_measures(row(density_type=float("nan")))["density_type"] is None
    assert "density_type" not in measures(row(), SQ_MILE)


@pytest.mark.parametrize(
    ("area_m2", "expected"),
    [
        (SQ_MILE, 1.0),
        (52.2531 * SQ_MILE, 52.25),
        (2834.123 * SQ_MILE, 2834.0),
        # Boston 10-9A, the smallest precinct piece, stays above zero.
        (1293.88497746427, 0.0004996),
        (0, None),
        (-5, None),
        (None, None),
        (float("nan"), None),
    ],
)
def test_square_miles_keeps_four_significant_figures(area_m2, expected):
    assert square_miles(area_m2) == expected
