"""Reads the downloaded inputs into data frames and maps district names to identities."""

from dataclasses import dataclass

import geopandas as gpd
import pandas as pd

from .config import (
    EXPECTED_DISTRICTS,
    INPUTS_BY_KEY,
    OFFICES,
    OFFICES_BY_NAME,
    REDISTRICTING_YEAR,
)
from .fetch import FetchedInput
from .gaps import GapTracker
from .identity import District, DistrictRegistry, IdentityError

DISPLAY_MATCH = "district-name-resolved-by-display"
_PRECINCT_KEY = {"city_town": str, "ward": str, "precinct": str}

# Precinct geometry property holding each office's district.
PRECINCT_GEOMETRY_COLUMNS = {
    "state-rep": "State_Rep",
    "state-senate": "State_Senate",
    "gov-council": "Gov_Council",
    "us-house": "US_House",
}


@dataclass
class Inputs:
    fetched: dict[str, FetchedInput]
    elections: pd.DataFrame
    district_pvi: pd.DataFrame
    district_demographics: pd.DataFrame
    city_town_demographics: pd.DataFrame
    precinct_demographics: pd.DataFrame
    precinct_table: pd.DataFrame
    presidential_votes: pd.DataFrame
    national_baseline: pd.DataFrame
    summaries: pd.DataFrame
    district_geometry: dict[str, gpd.GeoDataFrame]
    precinct_geometry: gpd.GeoDataFrame
    registry: DistrictRegistry
    census_year: int


def source_name(key: str) -> str:
    """The file name used in error messages for an input."""
    return INPUTS_BY_KEY[key].path.rsplit("/", 1)[-1]


def _csv(fetched: dict[str, FetchedInput], key: str, **kwargs) -> pd.DataFrame:
    return pd.read_csv(fetched[key].path, **kwargs)


def _latest(df: pd.DataFrame, column: str) -> pd.DataFrame:
    return df[df[column] == df[column].max()].reset_index(drop=True)


def _with_column(df: pd.DataFrame, name: str, values: list) -> pd.DataFrame:
    """Add a column without fragmenting wide frames."""
    return pd.concat(
        [df.drop(columns=[name], errors="ignore"), pd.Series(values, name=name, index=df.index)],
        axis=1,
    )


def load_inputs(
    fetched: dict[str, FetchedInput],
    gaps: GapTracker,
    expected_districts: dict[str, int] = EXPECTED_DISTRICTS,
) -> Inputs:
    """Read every input and attach canonical district identifiers.

    Current-cycle inputs must name only current districts, or IdentityError
    lists every unknown name. Elections and pre-2021 PVI years for former
    districts get an empty `district_id`, for later steps to drop.
    """
    table = _csv(fetched, "precinct_district", dtype=str)
    table["redistricting_year"] = table["redistricting_year"].astype(int)
    table = table[table["redistricting_year"] == REDISTRICTING_YEAR].reset_index(drop=True)
    registry = DistrictRegistry.from_precinct_table(table, source_name("precinct_district"))
    problems = registry.check_counts(expected_districts)
    if problems:
        raise IdentityError(f"{source_name('precinct_district')}: " + "; ".join(problems))

    district_demo = _latest(
        _csv(fetched, "district_demographics", dtype={"district": str}), "census_year"
    )
    census_year = int(district_demo["census_year"].iloc[0])

    inputs = Inputs(
        fetched=fetched,
        elections=_csv(
            fetched, "election_summaries", dtype={"district": str, "district_display": str}
        ),
        district_pvi=_csv(
            fetched, "district_pvi", dtype={"district": str, "district_display": str}
        ),
        district_demographics=district_demo,
        city_town_demographics=_latest(
            _csv(fetched, "city_town_demographics", dtype={"city_town": str}), "census_year"
        ),
        precinct_demographics=_latest(
            _csv(fetched, "precinct_demographics", dtype=_PRECINCT_KEY), "census_year"
        ),
        precinct_table=table,
        presidential_votes=_csv(fetched, "precinct_presidential_vote", dtype=_PRECINCT_KEY),
        national_baseline=_csv(fetched, "national_presidential_baseline"),
        summaries=_csv(fetched, "district_summaries", dtype=str),
        district_geometry={
            office.slug: gpd.read_file(fetched[office.geometry_key].path) for office in OFFICES
        },
        precinct_geometry=gpd.read_file(fetched["geometry_precinct"].path),
        registry=registry,
        census_year=census_year,
    )
    attach_district_ids(inputs, gaps)
    return inputs


def _lookup_all(registry: DistrictRegistry, office_names, raw_names) -> list[District | None]:
    out: list[District | None] = []
    for office_name, raw in zip(office_names, raw_names, strict=True):
        office = OFFICES_BY_NAME.get(office_name)
        out.append(
            registry.lookup(office, raw) if office is not None and isinstance(raw, str) else None
        )
    return out


def _unknown(source: str, office_names, raw_names, found) -> list[str]:
    return [
        f"{source}: {office} district {raw!r} matches no current district"
        for office, raw, district in zip(office_names, raw_names, found, strict=True)
        if district is None
    ]


def _resolve_pvi(inputs: Inputs, gaps: GapTracker, errors: list[str]) -> None:
    """PVI years after the redistricting year must name current districts.

    Earlier years describe the pre-2021 districts; rows for districts that no
    longer exist are left without an identifier, like former districts'
    elections. A name that matches only through its display name is a gap
    that must be listed.
    """
    df = inputs.district_pvi
    registry = inputs.registry
    source = source_name("district_pvi")
    by_short = {(d.office_slug, d.short_name): d for d in registry}
    listed = gaps.find(DISPLAY_MATCH, "district_pvi") is not None
    display_matches: dict[tuple[str, str], set[int]] = {}
    ids: list[str | None] = []
    for year, office_name, raw, display in zip(
        df["pvi_year"], df["office"], df["district"], df["district_display"], strict=True
    ):
        office = OFFICES_BY_NAME.get(office_name)
        if office is None:
            errors.append(f"{source}: unexpected office {office_name!r}")
            ids.append(None)
            continue
        district = registry.lookup(office, raw)
        if district is None and isinstance(display, str):
            by_display = by_short.get((office.slug, " ".join(display.split())))
            if by_display is not None:
                if listed:
                    district = by_display
                    display_matches.setdefault((raw, by_display.short_name), set()).add(int(year))
                else:
                    detail = f"{raw!r} ({year}) matched as {by_display.short_name}"
                    gaps.handle(DISPLAY_MATCH, "district_pvi", detail)
                    errors.append(
                        f"{source}: {office.name} district {raw!r} matches only by display name"
                    )
                    ids.append(None)
                    continue
        if district is None and int(year) > REDISTRICTING_YEAR:
            errors.append(
                f"{source}: {office.name} district {raw!r} ({year}) matches no current district"
            )
        ids.append(district.id if district else None)
    if display_matches:
        gaps.handle(DISPLAY_MATCH, "district_pvi", describe_display_matches(display_matches))
    inputs.district_pvi = _with_column(df, "district_id", ids)


def describe_display_matches(matches: dict[tuple[str, str], set[int]]) -> str:
    """One line per set of years: "2 names in 2008, 2012: 'a' as A, 'b' as B"."""
    by_years: dict[tuple[int, ...], list[str]] = {}
    for (raw, short), years in sorted(matches.items()):
        by_years.setdefault(tuple(sorted(years)), []).append(f"{raw!r} as {short}")
    groups = sorted(by_years.items(), key=lambda item: (-len(item[0]), item[0]))
    return "; ".join(
        f"{len(names)} {'name' if len(names) == 1 else 'names'} in "
        f"{', '.join(str(y) for y in years)}: {', '.join(names)}"
        for years, names in groups
    )


def attach_district_ids(inputs: Inputs, gaps: GapTracker) -> None:
    """Add a `district_id` column to every input that names districts."""
    registry = inputs.registry
    errors: list[str] = []

    _resolve_pvi(inputs, gaps, errors)

    for key, attr in (
        ("district_demographics", "district_demographics"),
        ("district_summaries", "summaries"),
    ):
        df = getattr(inputs, attr)
        found = _lookup_all(registry, df["office"], df["district"])
        errors.extend(_unknown(source_name(key), df["office"], df["district"], found))
        setattr(inputs, attr, _with_column(df, "district_id", [d.id if d else None for d in found]))

    for office in OFFICES:
        geo = inputs.district_geometry[office.slug]
        source = source_name(office.geometry_key)
        offices = [office.name] * len(geo)
        found = _lookup_all(registry, offices, geo["district"])
        errors.extend(_unknown(source, offices, geo["district"], found))
        geo["district_id"] = [d.id if d else None for d in found]
        present = {d.id for d in found if d}
        missing = [d.id for d in registry.by_office(office.slug) if d.id not in present]
        if missing:
            errors.append(f"{source}: no geometry for {', '.join(missing)}")

    pieces = inputs.precinct_geometry
    for office in OFFICES:
        column = PRECINCT_GEOMETRY_COLUMNS[office.slug]
        source = source_name("geometry_precinct")
        if column not in pieces:
            errors.append(f"{source}: no {column} property")
            continue
        offices = [office.name] * len(pieces)
        found = _lookup_all(registry, offices, pieces[column])
        assigned = pieces[column].notna().tolist()
        errors.extend(
            _unknown(
                source,
                [o for o, a in zip(offices, assigned, strict=True) if a],
                [r for r, a in zip(pieces[column], assigned, strict=True) if a],
                [f for f, a in zip(found, assigned, strict=True) if a],
            )
        )
        pieces[f"{office.column}_geometry_id"] = [d.id if d else None for d in found]

    table = inputs.precinct_table
    for office in OFFICES:
        offices = [office.name] * len(table)
        found = _lookup_all(registry, offices, table[office.column])
        table[f"{office.column}_id"] = [d.id if d else None for d in found]

    # Elections for former districts (U.S. House 10, pre-2021 names) are not errors.
    found = _lookup_all(registry, inputs.elections["office"], inputs.elections["district"])
    inputs.elections = _with_column(
        inputs.elections, "district_id", [d.id if d else None for d in found]
    )

    if errors:
        raise IdentityError("\n".join(sorted(set(errors))))
