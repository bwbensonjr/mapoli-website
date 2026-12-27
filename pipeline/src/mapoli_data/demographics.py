"""The demographic measures shown for districts, towns, and precincts."""

import math
from typing import Any

from .config import SQ_METERS_PER_SQ_MILE

# Output field -> ma-election-db column. Shares are fractions from 0 to 1.
SHARE_MEASURES = {
    "below_poverty": "below_poverty_pct",
    "college_degree": "ed_college_degree_pct",
    "white_working_class": "wwc_pct",
    "minority": "race_minority_pct",
    "white": "race_white_pct",
    "black": "race_black_pct",
    "asian": "race_asian_pct",
    "hispanic": "race_hispanic_pct",
}


def _number(value: Any) -> float | None:
    if value is None:
        return None
    try:
        number = float(value)
    except (TypeError, ValueError):
        return None
    return None if math.isnan(number) else number


def _rounded(value: Any, digits: int) -> float | None:
    number = _number(value)
    return None if number is None else round(number, digits)


def _whole(value: Any) -> int | None:
    number = _number(value)
    return None if number is None else int(round(number))


def square_miles(area_m2: Any) -> float | None:
    """Square miles to four significant figures, so the smallest pieces stay above zero."""
    number = _number(area_m2)
    if number is None or number <= 0:
        return None
    return float(f"{number / SQ_METERS_PER_SQ_MILE:.4g}")


def measures(row: Any, area_m2: Any) -> dict:
    """The common measures from one demographics row; missing values become null."""
    out = {
        "population": _whole(getattr(row, "total_population", None)),
        "area_sq_mi": square_miles(area_m2),
        "median_household_income": _whole(getattr(row, "median_household_income", None)),
        "median_age": _rounded(getattr(row, "median_age", None), 1),
    }
    for field, column in SHARE_MEASURES.items():
        out[field] = _rounded(getattr(row, column, None), 4)
    return out


def district_measures(row: Any) -> dict:
    out = measures(row, getattr(row, "area_m2", None))
    density = getattr(row, "density_type", None)
    out["density_type"] = density if isinstance(density, str) and density else None
    return out


def missing_measures(record: dict) -> list[str]:
    """Measures that are absent (not even an explicit null)."""
    expected = [
        "population",
        "area_sq_mi",
        "median_household_income",
        "median_age",
        *SHARE_MEASURES,
    ]
    return [field for field in expected if field not in record]
