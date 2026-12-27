"""Population-weighted overlaps between the five derived layers.

Everything comes from precinct membership: two features overlap when they
share precinct pieces. Containment is decided by membership (every piece of A
is in B), not by population, because ACS populations of split pieces are
fractional estimates.
"""

from itertools import combinations

import pandas as pd

from .config import DERIVED_LAYERS
from .geography import LAYER_COLUMNS

LAYER_PAIRS: tuple[tuple[str, str], ...] = tuple(combinations(DERIVED_LAYERS, 2))
SHARE_DIGITS = 4


def feature_totals(members: pd.DataFrame, layer: str) -> pd.DataFrame:
    column = LAYER_COLUMNS[layer]
    return members.groupby(column).agg(precincts=("id", "size"), population=("population", "sum"))


def _share(part: float, whole: float) -> float | None:
    return part / whole if whole > 0 else None


def compute_overlaps(members: pd.DataFrame) -> list[dict]:
    """One entry per layer pair, each with one row per overlapping feature pair."""
    members = members.assign(population=members["population"].fillna(0.0))
    totals = {layer: feature_totals(members, layer) for layer in DERIVED_LAYERS}
    out = []
    for a_layer, b_layer in LAYER_PAIRS:
        a_col, b_col = LAYER_COLUMNS[a_layer], LAYER_COLUMNS[b_layer]
        grouped = members.groupby([a_col, b_col]).agg(
            precincts=("id", "size"), population=("population", "sum")
        )
        rows = []
        for (a, b), shared in grouped.iterrows():
            a_total, b_total = totals[a_layer].loc[a], totals[b_layer].loc[b]
            rows.append(
                {
                    "a": a,
                    "b": b,
                    "precincts": int(shared["precincts"]),
                    "population": float(shared["population"]),
                    "share_of_a": _share(shared["population"], a_total["population"]),
                    "share_of_b": _share(shared["population"], b_total["population"]),
                    "a_within_b": int(shared["precincts"]) == int(a_total["precincts"]),
                    "b_within_a": int(shared["precincts"]) == int(b_total["precincts"]),
                }
            )
        rows.sort(key=lambda r: (r["a"], r["b"]))
        out.append({"a_layer": a_layer, "b_layer": b_layer, "rows": rows})
    return out


def check_shares(overlaps: list[dict], errors: list[str], digits: int = SHARE_DIGITS) -> None:
    """Each feature's shares across another layer must total 100% within rounding."""
    for pair in overlaps:
        for side, other in (("a", pair["b_layer"]), ("b", pair["a_layer"])):
            totals: dict[str, list[float]] = {}
            for row in pair["rows"]:
                share = row[f"share_of_{side}"]
                if share is None:
                    continue
                totals.setdefault(row[side], []).append(round(share, digits))
            for feature, shares in sorted(totals.items()):
                allowed = 0.5 * 10**-digits * len(shares) + 1e-9
                if abs(sum(shares) - 1.0) > allowed:
                    errors.append(
                        f"overlaps: {feature}'s population shares across {other} total "
                        f"{sum(shares):.4%}, not 100%"
                    )
