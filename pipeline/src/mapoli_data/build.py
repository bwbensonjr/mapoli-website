"""Builds, validates, and publishes every data file the atlas loads.

Nothing is published unless every check passes: files are written to a
temporary directory next to the output directory, validated, and only then
swapped into place. The manifest is written last.
"""

import gzip
import hashlib
import json
import shutil
import tempfile
from dataclasses import dataclass, field
from datetime import UTC, date, datetime
from pathlib import Path
from typing import Any

import pandas as pd
from pydantic import ValidationError

from . import geography as geo
from .config import (
    AREA_TOLERANCE,
    BASE_URL,
    EXPECTED_DISTRICTS,
    EXPECTED_MUNICIPALITIES,
    INPUTS_BY_KEY,
    OFFICES,
    PVI_TOLERANCE,
    REDISTRICTING_YEAR,
    SCHEMA_VERSION,
)
from .contract import model_for
from .demographics import district_measures, measures
from .fetch import FetchedInput
from .gaps import GapTracker
from .identity import District, municipality_id, precinct_id
from .inputs import Inputs, load_inputs
from .overlaps import check_shares, compute_overlaps
from .politics import (
    PVI_PAIRS,
    build_elections,
    district_pvi,
    former_members,
    incumbent_of,
    municipality_presidential,
    national_baseline,
    precinct_presidential,
    pvi_for_year,
    recompute_district_pvi,
)
from .summaries import by_district as summaries_by_district
from .summaries import digest as summary_digest
from .topology import Topology, check_features, check_shared_vertices

STARTUP_FILES = (
    "manifest.json",
    "boundaries.topojson",
    "districts.json",
    "municipalities.json",
    "overlaps.json",
)


class BuildError(RuntimeError):
    def __init__(self, problems: list[str]):
        self.problems = sorted(set(problems))
        super().__init__(
            f"the build found {len(self.problems)} problems:\n" + "\n".join(self.problems)
        )


@dataclass(frozen=True)
class BuildSettings:
    expected_districts: dict[str, int] = field(default_factory=lambda: dict(EXPECTED_DISTRICTS))
    expected_municipalities: int = EXPECTED_MUNICIPALITIES
    area_tolerance: float = AREA_TOLERANCE
    pvi_tolerance: float = PVI_TOLERANCE
    simplify: geo.SimplifySettings = field(default_factory=geo.SimplifySettings)
    base_url: str = BASE_URL


@dataclass
class BuildResult:
    out_dir: Path
    manifest: dict
    warnings: list[str]
    sizes: dict[str, tuple[int, int]]

    def startup_gzip_bytes(self) -> int:
        return sum(self.sizes[name][1] for name in STARTUP_FILES if name in self.sizes)


# --- Rounding -----------------------------------------------------------------------


def _round(value: float | None, digits: int) -> float | None:
    return None if value is None else round(float(value), digits)


def _pvi(pvi: dict | None) -> dict | None:
    if pvi is None:
        return None
    return {"value": round(float(pvi["value"]), 2), "label": pvi["label"]}


def _candidate(candidate: dict | None) -> dict | None:
    if candidate is None:
        return None
    return {**candidate, "percent": _round(candidate["percent"], 4)}


def _election(election: dict) -> dict:
    return {
        **election,
        "winner": _candidate(election["winner"]),
        "dem": _candidate(election["dem"]),
        "gop": _candidate(election["gop"]),
        "third_party": _candidate(election["third_party"]),
    }


def _presidential(history: list[dict]) -> list[dict]:
    return [
        {
            "year": entry["year"],
            "dem_votes": int(round(entry["dem_votes"])),
            "gop_votes": int(round(entry["gop_votes"])),
            "dem_share": _round(entry["dem_share"], 4),
            "pvi": _pvi(entry["pvi"]),
        }
        for entry in history
    ]


# --- Assembly -------------------------------------------------------------------------


@dataclass
class Assembled:
    files: dict[str, Any]
    latest_election_date: str
    pvi_year: int
    presidential_years: list[int]
    since: str


def _district_numbers(inputs: Inputs, errors: list[str]) -> dict[str, int]:
    numbers: dict[str, int] = {}
    for office in OFFICES:
        frame = inputs.district_geometry[office.slug]
        if "district_num" not in frame:
            errors.append(f"{office.slug} geometry has no district_num property")
            continue
        for district_id, number in zip(frame["district_id"], frame["district_num"], strict=True):
            if isinstance(district_id, str):
                numbers[district_id] = int(number)
    return numbers


def assemble(
    inputs: Inputs,
    pieces: pd.DataFrame,
    town_areas: dict[str, float],
    as_of: date,
    settings: BuildSettings,
    errors: list[str],
) -> Assembled:
    members = geo.membership(pieces)
    overlap_pairs = compute_overlaps(members)
    check_shares(overlap_pairs, errors)

    results = build_elections(inputs.elections)
    pvi_by_district = district_pvi(inputs.district_pvi)
    national = national_baseline(inputs.national_baseline)
    votes = inputs.presidential_votes.copy()
    votes["precinct_id"] = [
        precinct_id(c, w, p)
        for c, w, p in zip(votes["city_town"], votes["ward"], votes["precinct"], strict=True)
    ]
    town_history = municipality_presidential(votes, national)
    precinct_history = precinct_presidential(votes, national)
    summaries = summaries_by_district(inputs.summaries, as_of)
    numbers = _district_numbers(inputs, errors)

    pvi_year = int(inputs.district_pvi["pvi_year"].max())
    if pvi_year not in PVI_PAIRS:
        errors.append(f"district PVI year {pvi_year} has no presidential pair to recompute it")
    else:
        recomputed = recompute_district_pvi(members, precinct_history, national, pvi_year)
        for district_id, entry in sorted(pvi_by_district.items()):
            published = entry["pvi"]["value"]
            value = recomputed.get(district_id)
            if value is None or abs(value - published) > settings.pvi_tolerance:
                shown = "none" if value is None else f"{value:.3f}"
                errors.append(
                    f"PVI check: {district_id} published {published:.3f}, recomputed {shown}"
                )

    # Counts from precinct membership.
    town_counts = {
        office.slug: members.groupby("city_town_id")[f"{office.column}_id"].nunique().to_dict()
        for office in OFFICES
    }
    precincts_per_town = members.groupby("city_town_id").size().to_dict()
    district_precincts: dict[str, int] = {}
    district_towns: dict[str, int] = {}
    for office in OFFICES:
        column = f"{office.column}_id"
        district_precincts.update(members.groupby(column).size().to_dict())
        district_towns.update(members.groupby(column)["city_town_id"].nunique().to_dict())

    demo_by_district = {r.district_id: r for r in inputs.district_demographics.itertuples()}

    # districts.json
    districts = []
    latest_dates = []
    for office in OFFICES:
        for district in sorted(
            inputs.registry.by_office(office.slug), key=lambda d: numbers.get(d.id, 10**6)
        ):
            record = _district_record(
                district,
                numbers,
                results.by_district.get(district.id, []),
                pvi_by_district.get(district.id),
                summaries.get(district.id),
                demo_by_district.get(district.id),
                district_towns.get(district.id, 0),
                district_precincts.get(district.id, 0),
                as_of,
                errors,
            )
            if record is not None:
                districts.append(record)
                latest_dates.append(record["latest_election"]["date"])
    offices = [
        {
            "id": office.slug,
            "name": office.name,
            "district_count": len(inputs.registry.by_office(office.slug)),
            "current_boundaries_since": results.since,
        }
        for office in OFFICES
    ]

    # municipalities.json
    municipalities = []
    for row in inputs.city_town_demographics.sort_values("city_town").itertuples():
        town_id = municipality_id(row.city_town)
        history = _presidential(town_history.get(row.city_town, []))
        town_pvi = pvi_for_year(history, pvi_year)
        if town_pvi is None:
            errors.append(f"{town_id} has no PVI for {pvi_year}")
        if town_id not in town_areas:
            errors.append(f"{town_id} has no precinct pieces, so no area")
        municipalities.append(
            {
                "id": town_id,
                "name": row.city_town,
                "county": row.county if isinstance(row.county, str) else None,
                "pvi": town_pvi,
                "presidential": history,
                "demographics": measures(row, town_areas.get(town_id)),
                "counts": {
                    "precincts": int(precincts_per_town.get(town_id, 0)),
                    **{
                        office.column: int(town_counts[office.slug].get(town_id, 0))
                        for office in OFFICES
                    },
                },
            }
        )
    municipalities.sort(key=lambda m: m["id"])

    # precincts.json
    demo_by_precinct = {
        precinct_id(r.city_town, r.ward, r.precinct): r
        for r in inputs.precinct_demographics.itertuples()
    }
    precincts = []
    for piece in members.sort_values("id").itertuples():
        history = _presidential(precinct_history.get(piece.id, []))
        has_ward = piece.ward not in ("", "-")
        demo = demo_by_precinct.get(piece.id)
        if demo is None:
            errors.append(f"{piece.id} has no demographics")
        precincts.append(
            {
                "id": piece.id,
                "municipality": piece.city_town_id,
                "city_town": piece.city_town,
                "ward": piece.ward if has_ward else None,
                "precinct": piece.precinct,
                "name": (
                    f"{piece.city_town} Ward {piece.ward} Precinct {piece.precinct}"
                    if has_ward
                    else f"{piece.city_town} Precinct {piece.precinct}"
                ),
                "short_name": f"{piece.ward}-{piece.precinct}" if has_ward else piece.precinct,
                "districts": {
                    office.column: getattr(piece, f"{office.column}_id") for office in OFFICES
                },
                "pvi": pvi_for_year(history, pvi_year),
                "presidential": history,
                "demographics": measures(demo, getattr(demo, "area_m2", None))
                if demo
                else measures(None, None),
            }
        )

    overlaps = {
        "schema_version": SCHEMA_VERSION,
        "census_year": inputs.census_year,
        "pairs": [
            {
                "a_layer": pair["a_layer"],
                "b_layer": pair["b_layer"],
                "rows": [
                    {
                        **row,
                        "population": int(round(row["population"])),
                        "share_of_a": _round(row["share_of_a"], 4),
                        "share_of_b": _round(row["share_of_b"], 4),
                    }
                    for row in pair["rows"]
                ],
            }
            for pair in overlap_pairs
        ],
    }

    files: dict[str, Any] = {
        "districts.json": {
            "schema_version": SCHEMA_VERSION,
            "census_year": inputs.census_year,
            "pvi_year": pvi_year,
            "offices": offices,
            "districts": districts,
        },
        "municipalities.json": {
            "schema_version": SCHEMA_VERSION,
            "census_year": inputs.census_year,
            "pvi_year": pvi_year,
            "municipalities": municipalities,
        },
        "overlaps.json": overlaps,
        "precincts.json": {
            "schema_version": SCHEMA_VERSION,
            "census_year": inputs.census_year,
            "pvi_year": pvi_year,
            "precincts": precincts,
        },
    }
    for office in OFFICES:
        files[f"elections/{office.slug}.json"] = {
            "schema_version": SCHEMA_VERSION,
            "office": office.slug,
            "current_boundaries_since": results.since,
            "districts": {
                district_id: [_election(e) for e in history]
                for district_id, history in results.for_office(office.slug).items()
            },
        }
    presidential_years = sorted(int(y) for y in inputs.presidential_votes["election_year"].unique())
    return Assembled(
        files=files,
        latest_election_date=max(latest_dates) if latest_dates else "",
        pvi_year=pvi_year,
        presidential_years=presidential_years,
        since=results.since,
    )


def _district_record(
    district: District,
    numbers: dict[str, int],
    history: list[dict],
    pvi: dict | None,
    summary: dict | None,
    demo: Any,
    towns: int,
    precincts: int,
    as_of: date,
    errors: list[str],
) -> dict | None:
    latest = history[0] if history else None
    problems = []
    if latest is None:
        problems.append(f"{district.id} has no election, so no incumbent")
    if pvi is None:
        problems.append(f"{district.id} has no PVI")
    if summary is None:
        problems.append(f"{district.id} has no summary in force on {as_of.isoformat()}")
    if demo is None:
        problems.append(f"{district.id} has no demographics")
    if district.id not in numbers:
        problems.append(f"{district.id} has no district number")
    if problems:
        errors.extend(problems)
        return None
    assert latest is not None and pvi is not None
    return {
        "id": district.id,
        "office": district.office_slug,
        "number": numbers[district.id],
        "name": district.full_name,
        "short_name": district.short_name,
        "incumbent": incumbent_of(latest),
        "former_members": former_members(history, latest["winner"]["name"]),
        "latest_election": _election(latest),
        "pvi": _pvi(pvi["pvi"]),
        "pvi_history": [{**h, "value": round(h["value"], 2)} for h in pvi["pvi_history"]],
        "summary": summary,
        "demographics": district_measures(demo),
        "counts": {"municipalities": int(towns), "precincts": int(precincts)},
    }


# --- Writing --------------------------------------------------------------------------


def dumps(obj: Any) -> bytes:
    """Deterministic JSON: sorted keys, compact separators, UTF-8."""
    return json.dumps(obj, sort_keys=True, separators=(",", ":"), ensure_ascii=False).encode()


def file_hash(path: Path) -> tuple[str, int]:
    data = path.read_bytes()
    return hashlib.sha256(data).hexdigest(), len(data)


def gzip_size(path: Path) -> int:
    return len(gzip.compress(path.read_bytes(), compresslevel=9, mtime=0))


def validate_files(files: dict[str, Any], errors: list[str]) -> None:
    """Check every output against its contract model, naming the file and field."""
    for name, obj in sorted(files.items()):
        try:
            model_for(name).model_validate(obj)
        except ValidationError as exc:
            for problem in exc.errors():
                where = ".".join(str(part) for part in problem["loc"])
                errors.append(f"schema: {name}: {where}: {problem['msg']}")


def build(
    fetched: dict[str, FetchedInput],
    out_dir: Path,
    *,
    as_of: date,
    pipeline_version: str,
    gaps: GapTracker,
    settings: BuildSettings | None = None,
    now: datetime | None = None,
) -> BuildResult:
    settings = settings or BuildSettings()
    out_dir = Path(out_dir)
    errors: list[str] = []

    inputs = load_inputs(fetched, gaps, expected_districts=settings.expected_districts)
    pieces = geo.prepare_pieces(inputs, gaps, errors)
    expected = geo.expected_features(inputs)
    geo.check_municipality_count(expected, errors, settings.expected_municipalities)
    geo.check_coverage(pieces, expected, errors)
    areas = geo.dissolved_areas(pieces)
    geo.check_areas(areas, geo.official_areas(inputs), gaps, errors, settings.area_tolerance)

    assembled = assemble(inputs, pieces, areas["city-town"], as_of, settings, errors)
    validate_files(assembled.files, errors)

    out_dir.parent.mkdir(parents=True, exist_ok=True)
    staging = Path(tempfile.mkdtemp(prefix=f".{out_dir.name}-build-", dir=out_dir.parent))
    try:
        geo.build_topology(pieces, staging, settings.simplify)
        topologies = {}
        for name in ("boundaries.topojson", "precincts.topojson"):
            topologies[name] = Topology.read(staging / name)
            validate_files({name: topologies[name].data}, errors)
        expected_with_precincts = {**expected, "precinct": set(pieces["id"])}
        for name, topology in topologies.items():
            check_features(topology, name, expected_with_precincts, errors)
        check_shared_vertices(
            topologies["boundaries.topojson"], topologies["precincts.topojson"], errors
        )

        errors.extend(gaps.unlisted)
        if errors:
            raise BuildError(errors)

        for name, obj in assembled.files.items():
            path = staging / name
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(dumps(obj))

        outputs = []
        sizes: dict[str, tuple[int, int]] = {}
        for path in sorted(p for p in staging.rglob("*") if p.is_file()):
            name = path.relative_to(staging).as_posix()
            sha256, size = file_hash(path)
            outputs.append({"path": name, "sha256": sha256, "size": size})
            sizes[name] = (size, gzip_size(path))

        warnings = gaps.stale_warnings()
        built_at = (now or datetime.now(UTC)).replace(microsecond=0)
        manifest = {
            "schema_version": SCHEMA_VERSION,
            "built_at": built_at.isoformat().replace("+00:00", "Z"),
            "as_of": as_of.isoformat(),
            "pipeline_version": pipeline_version,
            "source": settings.base_url,
            "redistricting_year": REDISTRICTING_YEAR,
            "pvi_year": assembled.pvi_year,
            "census_year": inputs.census_year,
            "presidential_years": assembled.presidential_years,
            "latest_election_date": assembled.latest_election_date,
            "summary_digest": summary_digest(inputs.summaries, as_of),
            "inputs": [
                {
                    "key": f.key,
                    "label": f.label,
                    "url": f.url,
                    "sha256": f.sha256,
                    "size": f.size,
                }
                for f in sorted(fetched.values(), key=lambda f: f.key)
            ],
            "outputs": outputs,
            "known_gaps": gaps.report(),
            "warnings": warnings,
        }
        manifest_errors: list[str] = []
        validate_files({"manifest.json": manifest}, manifest_errors)
        if manifest_errors:
            raise BuildError(manifest_errors)
        (staging / "manifest.json").write_bytes(dumps(manifest))
        sizes["manifest.json"] = (
            (staging / "manifest.json").stat().st_size,
            gzip_size(staging / "manifest.json"),
        )
        _swap_into_place(staging, out_dir)
    except BaseException:
        shutil.rmtree(staging, ignore_errors=True)
        raise
    return BuildResult(out_dir=out_dir, manifest=manifest, warnings=warnings, sizes=sizes)


def _swap_into_place(staging: Path, out_dir: Path) -> None:
    previous = None
    if out_dir.exists():
        previous = out_dir.with_name(f".{out_dir.name}-previous")
        shutil.rmtree(previous, ignore_errors=True)
        out_dir.rename(previous)
    staging.rename(out_dir)
    if previous is not None:
        shutil.rmtree(previous, ignore_errors=True)


def input_label(key: str) -> str:
    return INPUTS_BY_KEY[key].label
