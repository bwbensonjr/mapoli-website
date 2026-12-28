"""Incumbents, election histories, and PVI.

PVI for towns and precincts is ported from mapoli's `R/pvi_utils.R`: the
Democratic share of the two-party vote in two presidential elections
combined, minus the national share for the same pair, in points.
"""

import math
from collections.abc import Mapping
from dataclasses import dataclass
from typing import Any

import pandas as pd

from .config import OFFICES, REDISTRICTING_YEAR

# Each PVI year pairs a presidential election with the one before it.
PVI_PAIRS = {2016: (2012, 2016), 2020: (2016, 2020), 2024: (2020, 2024)}

PARTY_CODES = {"Democratic": "D", "Republican": "R"}


def party_code(party: object) -> str:
    """D, R, or O (any other party or none), for map shading."""
    return PARTY_CODES.get(party if isinstance(party, str) else "", "O")


def round_half_up(value: float) -> int:
    return int(math.floor(value + 0.5))


def pvi_label(value: float | None) -> str | None:
    """ "EVEN" under half a point from zero, otherwise "D+n" or "R+n", n rounded half up."""
    if value is None or math.isnan(value):
        return None
    if abs(value) < 0.5:
        return "EVEN"
    return f"{'D' if value > 0 else 'R'}+{round_half_up(abs(value))}"


def dem_share(dem: float, gop: float) -> float | None:
    total = dem + gop
    return dem / total if total > 0 else None


def pvi_value(
    dem_votes: Mapping[int, float | None],
    gop_votes: Mapping[int, float | None],
    national: Mapping[int, tuple[float, float]],
    year: int,
) -> float | None:
    """PVI in points for `year`, or None when either election's votes are missing."""
    first, second = PVI_PAIRS[year]
    votes = [
        dem_votes.get(first),
        dem_votes.get(second),
        gop_votes.get(first),
        gop_votes.get(second),
    ]
    if any(v is None or (isinstance(v, float) and math.isnan(v)) for v in votes):
        return None
    d1, d2, g1, g2 = (float(v) for v in votes)  # type: ignore[arg-type]
    local = dem_share(d1 + d2, g1 + g2)
    nd1, ng1 = national[first]
    nd2, ng2 = national[second]
    reference = dem_share(nd1 + nd2, ng1 + ng2)
    if local is None or reference is None:
        return None
    return (local - reference) * 100


def national_baseline(df: pd.DataFrame) -> dict[int, tuple[float, float]]:
    return {int(r.election_year): (float(r.dem_votes), float(r.gop_votes)) for r in df.itertuples()}


# --- Elections ---------------------------------------------------------------


def _text(value: Any) -> str | None:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    text = str(value).strip()
    return text or None


def _int(value: Any) -> int | None:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    return int(round(float(value)))


def _float(value: Any) -> float | None:
    if value is None or (isinstance(value, float) and math.isnan(value)):
        return None
    return float(value)


def current_boundaries_since(elections: pd.DataFrame) -> str:
    """The first regular state election after the redistricting year, from the data."""
    state = elections[
        elections["office"].isin(["State Representative", "State Senate"])
        & ~elections["is_special"].astype(bool)
        & (elections["election_date"].str[:4].astype(int) > REDISTRICTING_YEAR)
    ]
    if state.empty:
        raise ValueError(f"no regular state election after {REDISTRICTING_YEAR}")
    return str(state["election_date"].min())


def _candidate(row, role: str, party: str | None) -> dict | None:
    name = _text(getattr(row, f"name_{role}"))
    if name is None:
        return None
    return {
        "name": name,
        "party": party or _text(getattr(row, f"party_{role}", None)) or "Other",
        "city_town": _text(getattr(row, f"city_town_{role}")),
        "votes": _int(getattr(row, f"votes_{role}")),
        "percent": _float(getattr(row, f"percent_{role}")),
    }


def _winner_role(row) -> str:
    winner = row.id_winner
    for role in ("dem", "gop", "third_party", "write_in"):
        candidate = getattr(row, f"id_{role}")
        if not (isinstance(candidate, float) and math.isnan(candidate)) and candidate == winner:
            return role
    return "other"


def election_record(row, since: str) -> dict:
    party = _text(row.party_winner)
    party = None if party in (None, "None") else party
    return {
        "date": str(row.election_date),
        "special": bool(row.is_special),
        "current_boundaries": str(row.election_date) >= since,
        "total_votes": _int(row.total_votes),
        "winner": {
            "name": _text(row.name_winner) or "",
            "party": party or "Other",
            "party_code": party_code(party),
            "city_town": _text(row.city_town_winner),
            "role": _winner_role(row),
            "votes": _int(row.votes_winner),
            "percent": _float(row.percent_winner),
        },
        "dem": _candidate(row, "dem", "Democratic"),
        "gop": _candidate(row, "gop", "Republican"),
        "third_party": _candidate(row, "third_party", None),
    }


@dataclass
class ElectionResults:
    since: str
    by_district: dict[str, list[dict]]  # district id -> elections, newest first

    def latest(self, district_id: str) -> dict | None:
        history = self.by_district.get(district_id)
        return history[0] if history else None

    def for_office(self, office_slug: str) -> dict[str, list[dict]]:
        prefix = f"{office_slug}/"
        return {k: v for k, v in sorted(self.by_district.items()) if k.startswith(prefix)}


def build_elections(elections: pd.DataFrame) -> ElectionResults:
    """Election histories for current districts, newest first.

    Rows for former districts (no `district_id`) are dropped. On a date with
    both a special and a regular election, the regular one counts as later.
    """
    since = current_boundaries_since(elections)
    rows = elections[elections["district_id"].notna()].drop_duplicates("election_id")
    rows = rows.assign(_regular=~rows["is_special"].astype(bool)).sort_values(
        ["district_id", "election_date", "_regular", "election_id"],
        ascending=[True, False, False, False],
    )
    by_district: dict[str, list[dict]] = {}
    for row in rows.itertuples(index=False):
        by_district.setdefault(row.district_id, []).append(election_record(row, since))
    return ElectionResults(since=since, by_district=by_district)


def incumbent_of(latest: dict) -> dict:
    winner = latest["winner"]
    return {
        "name": winner["name"],
        "party": winner["party"],
        "party_code": winner["party_code"],
        "city_town": winner["city_town"],
        "elected": latest["date"],
        "special": latest["special"],
    }


def former_members(history: list[dict], incumbent_name: str) -> list[dict]:
    """Everyone but the incumbent who won an election in `history`.

    `history` is newest first. Each person appears once, by exact winner name,
    with the first and last elections they won and whether any win was under
    the current boundaries; the list is ordered by last win, newest first.
    """
    members: dict[str, dict] = {}
    for record in history:
        winner = record["winner"]
        name = winner["name"]
        if not name or name == incumbent_name:
            continue
        member = members.get(name)
        if member is None:
            members[name] = {
                "name": name,
                "party_code": winner["party_code"],
                "first_won": record["date"],
                "last_won": record["date"],
                "current_boundaries": bool(record["current_boundaries"]),
            }
        else:
            member["first_won"] = record["date"]
            member["current_boundaries"] = member["current_boundaries"] or bool(record["current_boundaries"])
    return list(members.values())


# --- District PVI ------------------------------------------------------------


def district_pvi(pvi: pd.DataFrame) -> dict[str, dict]:
    """Each current district's PVI (latest year) and history, as published."""
    rows = pvi[pvi["district_id"].notna()].sort_values(["district_id", "pvi_year"])
    out: dict[str, dict] = {}
    for district_id, group in rows.groupby("district_id", sort=True):
        history = [
            {
                "year": int(r.pvi_year),
                "value": float(r.pvi_n),
                "label": str(r.pvi),
                "current_boundaries": int(r.pvi_year) > REDISTRICTING_YEAR,
            }
            for r in group.itertuples()
        ]
        latest = history[-1]
        out[str(district_id)] = {
            "pvi": {"value": latest["value"], "label": latest["label"]},
            "pvi_year": latest["year"],
            "pvi_history": history,
        }
    return out


# --- Town and precinct presidential history and PVI ------------------------------


def _votes_by_key(votes: pd.DataFrame, key: str) -> dict[str, dict[int, tuple[float, float]]]:
    out: dict[str, dict[int, tuple[float, float]]] = {}
    grouped = votes.groupby([key, "election_year"])[["dem_votes", "gop_votes"]].sum(min_count=1)
    for (k, year), row in grouped.iterrows():
        out.setdefault(str(k), {})[int(year)] = (float(row["dem_votes"]), float(row["gop_votes"]))
    return out


def presidential_history(
    votes_by_year: dict[int, tuple[float, float]],
    national: dict[int, tuple[float, float]],
    years: list[int],
) -> list[dict]:
    """One entry per year with votes; a year whose votes are missing is left out."""
    votes_by_year = {y: v for y, v in votes_by_year.items() if not any(math.isnan(x) for x in v)}
    dem = {y: v[0] for y, v in votes_by_year.items()}
    gop = {y: v[1] for y, v in votes_by_year.items()}
    out = []
    for year in years:
        if year not in votes_by_year:
            continue
        d, g = votes_by_year[year]
        value = pvi_value(dem, gop, national, year) if year in PVI_PAIRS else None
        out.append(
            {
                "year": year,
                "dem_votes": d,
                "gop_votes": g,
                "dem_share": dem_share(d, g),
                "pvi": None if value is None else {"value": value, "label": pvi_label(value)},
            }
        )
    return out


def municipality_presidential(
    votes: pd.DataFrame, national: dict[int, tuple[float, float]]
) -> dict[str, list[dict]]:
    """Town totals: 2012 from the 2011-cycle precincts, later years from the 2021 cycle."""
    current = votes[votes["redistricting_year"] == REDISTRICTING_YEAR]
    earlier = votes[
        (votes["redistricting_year"] != REDISTRICTING_YEAR)
        & ~votes["election_year"].isin(current["election_year"].unique())
    ]
    combined = pd.concat([earlier, current])
    by_town = _votes_by_key(combined, "city_town")
    years = sorted(int(y) for y in combined["election_year"].unique())
    return {town: presidential_history(v, national, years) for town, v in by_town.items()}


def precinct_presidential(
    votes: pd.DataFrame, national: dict[int, tuple[float, float]]
) -> dict[str, list[dict]]:
    """Precinct history for the current cycle's elections; PVI only where both years exist.

    `votes` must carry a `precinct_id` column.
    """
    current = votes[votes["redistricting_year"] == REDISTRICTING_YEAR]
    by_precinct = _votes_by_key(current, "precinct_id")
    years = sorted(int(y) for y in current["election_year"].unique())
    return {pid: presidential_history(v, national, years) for pid, v in by_precinct.items()}


def pvi_for_year(history: list[dict], year: int) -> dict | None:
    """The PVI for `year`, or None (unavailable) when either election's votes are missing."""
    for entry in history:
        if entry["year"] == year:
            return entry["pvi"]
    return None


def recompute_district_pvi(
    members: pd.DataFrame,
    votes_by_precinct: dict[str, list[dict]],
    national: dict[int, tuple[float, float]],
    year: int,
) -> dict[str, float | None]:
    """District PVI recomputed from precinct votes, to validate the published values."""
    first, second = PVI_PAIRS[year]
    out: dict[str, float | None] = {}
    for office in OFFICES:
        column = f"{office.column}_id"
        sums: dict[str, dict[int, list[float]]] = {}
        for pid, district in zip(members["id"], members[column], strict=True):
            for entry in votes_by_precinct.get(pid, []):
                if entry["year"] in (first, second):
                    acc = sums.setdefault(district, {}).setdefault(entry["year"], [0.0, 0.0])
                    acc[0] += entry["dem_votes"]
                    acc[1] += entry["gop_votes"]
        for district, by_year in sums.items():
            dem = {y: v[0] for y, v in by_year.items()}
            gop = {y: v[1] for y, v in by_year.items()}
            out[district] = pvi_value(dem, gop, national, year)
    return out
