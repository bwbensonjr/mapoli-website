"""A complete synthetic input set in ma-election-db's formats, for offline builds.

It is built on the five precinct pieces in `synthetic.py`: three towns and two
districts per office. District PVI is computed from the precinct votes with
the pipeline's own formula, so the build's PVI check passes until a test
changes a value. Tests edit `frames` before calling `write`.
"""

from dataclasses import dataclass
from datetime import date
from pathlib import Path

import geopandas as gpd
import httpx
import pandas as pd
import synthetic

from mapoli_data.build import BuildSettings
from mapoli_data.config import INPUTS, OFFICES
from mapoli_data.fetch import FetchedInput, content_hash
from mapoli_data.politics import pvi_label, pvi_value

BASE_URL = "https://data.example.test/ma-election-db/data/"
AS_OF = date(2026, 12, 27)
SETTINGS = BuildSettings(
    expected_districts={office.slug: 2 for office in OFFICES},
    expected_municipalities=3,
    base_url=BASE_URL,
)

# District id -> (name as published, number within the office, display name).
DISTRICTS = {
    synthetic.FIRST_REP: ("First Fixture", 1, "1st Fixture"),
    synthetic.SECOND_REP: ("Second Fixture", 2, "2nd Fixture"),
    synthetic.BIG_SENATE: ("Fixture and Test", 1, "Fixture and Test"),
    synthetic.SMALL_SENATE: ("Test", 2, "Test"),
    "gov-council/first": ("First", 1, "First District"),
    "gov-council/second": ("Second", 2, "Second District"),
    "us-house/first": ("1", 1, "1"),
    "us-house/second": ("2", 2, "2"),
}
OFFICE_BY_SLUG = {o.slug: o for o in OFFICES}

NATIONAL = {
    2012: (65_915_795, 60_933_504),
    2016: (65_853_514, 62_984_828),
    2020: (81_283_501, 74_223_975),
    2024: (75_017_613, 77_302_580),
}
# Democratic share of each piece's two-party vote, and its shift by year.
SHARES = {
    "precinct/alpha-1": 0.62,
    "precinct/alpha-2": 0.48,
    "precinct/beta-1-1": 0.71,
    "precinct/beta-1-2": 0.55,
    "precinct/gamma-1": 0.40,
}
SHIFT = {2012: 0.02, 2016: 0.0, 2020: 0.03, 2024: -0.01}

ROLES = ("dem", "gop", "third_party", "write_in")
ROLE_PARTY = {"dem": "Democratic", "gop": "Republican"}


def candidate(cid, name, votes, percent, city_town="Alpha", party=None) -> dict:
    return {
        "id": cid,
        "name": name,
        "votes": votes,
        "percent": percent,
        "city_town": city_town,
        "party": party,
    }


def election_row(
    election_id: int,
    date: str,
    winner: str,
    *,
    office: str,
    district: str,
    district_id: str | None = None,
    special: bool = False,
    **candidates: dict,
) -> dict:
    """One row of ma-election-db's general election summaries."""
    row = {
        "office": office,
        "district": district,
        "district_display": district,
        "election_id": election_id,
        "election_date": date,
        "is_special": int(special),
        "total_votes": sum(c["votes"] for c in candidates.values()),
    }
    if district_id is not None:
        row["district_id"] = district_id
    for role in ROLES:
        c = candidates.get(role)
        for field in ("id", "name", "city_town", "votes", "percent", "party"):
            row[f"{field}_{role}"] = c[field] if c else None
    w = candidates[winner]
    row.update(
        id_winner=w["id"],
        name_winner=w["name"],
        city_town_winner=w["city_town"],
        votes_winner=w["votes"],
        percent_winner=w["percent"],
        party_winner=w["party"] or ROLE_PARTY.get(winner),
    )
    return row


def members(district_id: str) -> list[dict]:
    return [p for p in synthetic.PIECES if district_id in p["districts"]]


def piece_votes(piece: dict, year: int) -> tuple[int, int]:
    total = round(piece["population"] * 0.6)
    dem = round(total * (SHARES[piece["id"]] + SHIFT[year]))
    return dem, total - dem


def district_pvi_value(district_id: str, year: int = 2024) -> float:
    dem: dict[int, float] = {}
    gop: dict[int, float] = {}
    for y in (year - 4, year):
        votes = [piece_votes(p, y) for p in members(district_id)]
        dem[y] = float(sum(v[0] for v in votes))
        gop[y] = float(sum(v[1] for v in votes))
    value = pvi_value(dem, gop, NATIONAL, year)
    assert value is not None
    return value


def _measures(population: float) -> dict:
    return {
        "total_population": population,
        "median_household_income": 85_250.0,
        "median_age": 39.4,
        "below_poverty_pct": 0.081,
        "ed_college_degree_pct": 0.452,
        "wwc_pct": 0.22,
        "race_minority_pct": 0.31,
        "race_white_pct": 0.69,
        "race_black_pct": 0.08,
        "race_asian_pct": 0.07,
        "race_hispanic_pct": 0.11,
    }


def _office_name(district_id: str) -> str:
    return OFFICE_BY_SLUG[district_id.split("/")[0]].name


def _elections() -> pd.DataFrame:
    rows = []
    next_id = iter(range(1001, 2000))
    for n, (district_id, (name, _, _)) in enumerate(DISTRICTS.items()):
        office = _office_name(district_id)
        cid = 100 * (n + 1)
        dem = candidate(cid, f"Dana Demo {n}", 6000, 0.6)
        gop = candidate(cid + 1, f"Rory Repo {n}", 4000, 0.4)
        for when in ("2022-11-08", "2024-11-05"):
            rows.append(
                election_row(
                    next(next_id), when, "dem", office=office, district=name, dem=dem, gop=gop
                )
            )
    rows.append(
        election_row(
            next(next_id),
            "2020-11-03",
            "dem",
            office="State Representative",
            district="First Fixture",
            dem=candidate(90, "Earlier Member", 5000, 1.0),
        )
    )
    rows.append(
        election_row(
            next(next_id),
            "2025-06-10",
            "gop",
            office="State Representative",
            district="Second Fixture",
            special=True,
            dem=candidate(91, "Sam Special", 1900, 0.48),
            gop=candidate(92, "Pat Special", 2100, 0.52, city_town="Gamma"),
        )
    )
    rows.append(  # a district that no longer exists
        election_row(
            next(next_id),
            "2020-11-03",
            "dem",
            office="U.S. House",
            district="10",
            dem=candidate(93, "Former Member", 9000, 1.0),
        )
    )
    return pd.DataFrame(rows)


def _district_pvi() -> pd.DataFrame:
    rows = []
    for district_id, (name, _, display) in DISTRICTS.items():
        office = _office_name(district_id)
        value = district_pvi_value(district_id)
        rows.append((2024, office, name, display, value, pvi_label(value)))
        if district_id.startswith(("state-rep/", "state-senate/")):
            rows.append((2020, office, name, display, 4.0, "D+4"))
    rows.append((2016, "State Representative", "Third Fixture", "3rd Fixture", 1.0, "D+1"))
    return pd.DataFrame(
        rows, columns=["pvi_year", "office", "district", "district_display", "pvi_n", "pvi"]
    )


def _district_demographics() -> pd.DataFrame:
    rows = []
    for census_year in (2019, 2024):
        for district_id, (name, _, _) in DISTRICTS.items():
            pieces = members(district_id)
            rows.append(
                {
                    "census_year": census_year,
                    "office": _office_name(district_id),
                    "district": name,
                    **_measures(sum(p["population"] for p in pieces)),
                    "area_m2": sum(p["shape"].area for p in pieces),
                    "density_type": "medium",
                }
            )
    return pd.DataFrame(rows)


def _towns() -> list[str]:
    return sorted({p["town"] for p in synthetic.PIECES})


def _city_town_demographics() -> pd.DataFrame:
    rows = []
    for n, town in enumerate(_towns()):
        population = sum(p["population"] for p in synthetic.PIECES if p["town"] == town)
        rows.append(
            {
                "census_year": 2024,
                "city_town_fips": 2500000001 + n,
                "city_town": town,
                "county": "Fixture",
                **_measures(population),
            }
        )
    return pd.DataFrame(rows)


def _precinct_name(piece: dict) -> str:
    ward = piece["ward"]
    return f"{piece['town']} {piece['precinct'] if ward == '-' else ward + '-' + piece['precinct']}"


def _precinct_demographics() -> pd.DataFrame:
    rows = [
        {
            "census_year": 2024,
            "name": _precinct_name(p),
            "city_town": p["town"],
            "ward": p["ward"],
            "precinct": p["precinct"],
            **_measures(p["population"]),
            "area_m2": p["shape"].area,
        }
        for p in synthetic.PIECES
    ]
    return pd.DataFrame(rows)


def _precinct_district() -> pd.DataFrame:
    rows = []
    for p in synthetic.PIECES:
        rep, senate, council, house = (DISTRICTS[d][0] for d in p["districts"])
        key = {"city_town": p["town"], "ward": p["ward"], "precinct": p["precinct"]}
        rows.append(
            {
                "redistricting_year": 2021,
                **key,
                "state_rep": rep,
                "state_senate": senate,
                "us_house": house,
                "gov_council": council,
            }
        )
        rows.append(  # the earlier map, which the build ignores
            {
                "redistricting_year": 2011,
                **key,
                "state_rep": "Third Fixture",
                "state_senate": "Old Test",
                "us_house": "10",
                "gov_council": "Ninth",
            }
        )
    return pd.DataFrame(rows)


def _presidential_votes() -> pd.DataFrame:
    rows = []
    for p in synthetic.PIECES:
        key = {"city_town": p["town"], "ward": p["ward"], "precinct": p["precinct"]}
        for redistricting_year, years in ((2011, (2012, 2016)), (2021, (2016, 2020, 2024))):
            for year in years:
                dem, gop = piece_votes(p, year)
                rows.append(
                    {
                        "election_year": year,
                        "redistricting_year": redistricting_year,
                        **key,
                        "dem_votes": float(dem),
                        "gop_votes": float(gop),
                    }
                )
    return pd.DataFrame(rows)


def _national() -> pd.DataFrame:
    return pd.DataFrame(
        [(year, dem, gop) for year, (dem, gop) in NATIONAL.items()],
        columns=["election_year", "dem_votes", "gop_votes"],
    )


def _summaries() -> pd.DataFrame:
    rows = []
    for district_id, (name, _, _) in DISTRICTS.items():
        published = "Fixture & Test" if name == "Fixture and Test" else name
        rows.append(
            (_office_name(district_id), published, "2023-01-04", f"The {published} district.")
        )
    return pd.DataFrame(rows, columns=["office", "district", "effective_date", "summary"])


def _precinct_geometry() -> gpd.GeoDataFrame:
    pieces = synthetic.pieces()
    return gpd.GeoDataFrame(
        {
            "name": [_precinct_name(p) for p in synthetic.PIECES],
            "city_town": pieces["city_town"],
            "Ward": pieces["ward"],
            "Pct": pieces["precinct"],
            "State_Rep": [DISTRICTS[d][0] for d in pieces["state_rep_id"]],
            "State_Senate": [DISTRICTS[d][0] for d in pieces["state_senate_id"]],
            "US_House": [DISTRICTS[d][0] for d in pieces["us_house_id"]],
            "Gov_Council": [DISTRICTS[d][0] for d in pieces["gov_council_id"]],
        },
        geometry=pieces.geometry,
        crs=pieces.crs,
    )


def _district_geometry(office_slug: str) -> gpd.GeoDataFrame:
    pieces = synthetic.pieces()
    column = f"{OFFICE_BY_SLUG[office_slug].column}_id"
    dissolved = pieces[[column, "geometry"]].dissolve(by=column).reset_index()
    names = [DISTRICTS[d] for d in dissolved[column]]
    return gpd.GeoDataFrame(
        {
            "district": [n[0] for n in names],
            "district_display": [n[2] for n in names],
            "district_num": [n[1] for n in names],
            "shape_area": dissolved.geometry.area.round(2),
        },
        geometry=dissolved.geometry,
        crs=pieces.crs,
    )


@dataclass
class SyntheticInputs:
    frames: dict[str, pd.DataFrame]
    geometry: dict[str, gpd.GeoDataFrame]

    def write(self, root: Path) -> dict[str, FetchedInput]:
        """Write every input under `root` as the published site lays them out."""
        root = Path(root)
        fetched: dict[str, FetchedInput] = {}
        for item in INPUTS:
            path = root / item.path
            path.parent.mkdir(parents=True, exist_ok=True)
            if item.key in self.geometry:
                path.unlink(missing_ok=True)
                self.geometry[item.key].to_file(path, driver="GeoJSON")
            elif item.path.endswith(".gz"):
                compression = {"method": "gzip", "mtime": 0}
                self.frames[item.key].to_csv(path, index=False, compression=compression)
            else:
                self.frames[item.key].to_csv(path, index=False)
            sha256, size = content_hash(path.read_bytes())
            fetched[item.key] = FetchedInput(
                item.key, item.label, item.url(BASE_URL), sha256, size, path
            )
        return fetched


def synthetic_inputs() -> SyntheticInputs:
    """A fresh, valid input set; each call returns new frames."""
    return SyntheticInputs(
        frames={
            "election_summaries": _elections(),
            "district_pvi": _district_pvi(),
            "district_demographics": _district_demographics(),
            "city_town_demographics": _city_town_demographics(),
            "precinct_demographics": _precinct_demographics(),
            "precinct_district": _precinct_district(),
            "precinct_presidential_vote": _presidential_votes(),
            "national_presidential_baseline": _national(),
            "district_summaries": _summaries(),
        },
        geometry={
            "geometry_precinct": _precinct_geometry(),
            **{office.geometry_key: _district_geometry(office.slug) for office in OFFICES},
        },
    )


def serve(root: Path, base_url: str = BASE_URL) -> httpx.MockTransport:
    """An HTTP transport that serves the files under `root` at `base_url`."""

    def handler(request: httpx.Request) -> httpx.Response:
        url = str(request.url)
        path = Path(root) / url[len(base_url) :] if url.startswith(base_url) else None
        if path is None or not path.is_file():
            return httpx.Response(404)
        return httpx.Response(200, content=path.read_bytes())

    return httpx.MockTransport(handler)
