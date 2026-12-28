"""Precinct pieces and the five layers dissolved from them.

geopandas prepares the pieces (identifiers, district assignments, known gaps,
repairs to the mosaic, equal-area measurements), and mapshaper builds the web
topology: one cleaning and simplification of the shared precinct arcs, then a
dissolve for each derived layer, so every town and district edge is made of
precinct edges.
"""

import json
import os
import shutil
import subprocess
import tempfile
from dataclasses import dataclass
from pathlib import Path

import geopandas as gpd
import pandas as pd

from .config import (
    AREA_TOLERANCE,
    DERIVED_LAYERS,
    EXPECTED_MUNICIPALITIES,
    OFFICES,
    OFFICES_BY_SLUG,
    REDISTRICTING_YEAR,
)
from .gaps import GapTracker
from .identity import municipality_id, precinct_id
from .inputs import PRECINCT_GEOMETRY_COLUMNS, Inputs, source_name
from .repair import repair_pieces

EQUAL_AREA_CRS = "EPSG:5070"
WEB_CRS = "EPSG:4326"

# The precinct table column that assigns each piece to a feature of a layer.
LAYER_COLUMNS = {
    "city-town": "city_town_id",
    "state-rep": "state_rep_id",
    "state-senate": "state_senate_id",
    "gov-council": "gov_council_id",
    "us-house": "us_house_id",
}

REPO_ROOT = Path(__file__).resolve().parents[3]


@dataclass(frozen=True)
class SimplifySettings:
    """mapshaper settings, tuned against the startup size budget (see pipeline/README.md)."""

    retain_percent: float = 85.0
    quantization: int = 100_000
    # Vertices of neighboring precincts within this distance (degrees, about
    # 4-5 m) are snapped together. That pinches the long cracks between
    # neighbors into short gaps, each filled from the precincts it borders.
    snap_interval: float = 0.00005
    # Gaps narrower than this are filled. Pinned, since mapshaper's automatic
    # width (about 70 m for these precincts) moves with the geometry.
    gap_width: str = "70m"


def prepare_pieces(inputs: Inputs, gaps: GapTracker, errors: list[str]) -> gpd.GeoDataFrame:
    """Join the precinct geometry to the precinct table and apply known gaps.

    Returns one row per piece in its source CRS, with `id`, the town and four
    district identifiers, `population`, and `area_m2` measured in EPSG:5070
    before any simplification.
    """
    geo = inputs.precinct_geometry.copy()
    geo["city_town"] = geo["city_town"].astype(str).str.strip()
    geo["ward"] = geo["Ward"].astype(str).str.strip()
    geo["precinct"] = geo["Pct"].astype(str).str.strip()
    geo["id"] = [
        precinct_id(c, w, p)
        for c, w, p in zip(geo["city_town"], geo["ward"], geo["precinct"], strict=True)
    ]
    geo_source = source_name("geometry_precinct")
    table_source = source_name("precinct_district")
    for dup in sorted(set(geo.loc[geo["id"].duplicated(), "id"])):
        errors.append(f"{geo_source}: more than one piece is identified as {dup}")

    table = inputs.precinct_table.copy()
    table["id"] = [
        precinct_id(c, w, p)
        for c, w, p in zip(table["city_town"], table["ward"], table["precinct"], strict=True)
    ]
    for dup in sorted(set(table.loc[table["id"].duplicated(), "id"])):
        errors.append(f"{table_source}: more than one row is identified as {dup}")

    in_table = set(table["id"])
    keep = []
    for piece_id, name in zip(geo["id"], geo.get("name", geo["id"]), strict=True):
        if piece_id in in_table:
            keep.append(True)
            continue
        gap = gaps.handle(
            "precinct-missing-from-table",
            piece_id,
            f"{name} has geometry but no {REDISTRICTING_YEAR} precinct-to-district row",
        )
        # Unlisted pieces are dropped too, so the build can report every
        # problem before it fails.
        keep.append(gap is not None and gap.treatment != "exclude")
    geo = geo[keep]
    for missing in sorted(in_table - set(geo["id"])):
        errors.append(f"{table_source}: {missing} has no piece in {geo_source}")

    district_columns = [f"{o.column}_id" for o in OFFICES]
    pieces = geo[
        ["id", "ward", "precinct", "geometry", *[f"{o.column}_geometry_id" for o in OFFICES]]
    ].merge(
        table[["id", "city_town", *district_columns]], on="id", how="inner", validate="one_to_one"
    )
    pieces["city_town_id"] = [municipality_id(c) for c in pieces["city_town"]]

    for office in OFFICES:
        table_ids = pieces[f"{office.column}_id"]
        geometry_ids = pieces[f"{office.column}_geometry_id"]
        missing = pieces.loc[table_ids.isna(), "id"]
        for piece_id in missing:
            errors.append(f"{table_source}: {piece_id} has no {office.name} district")
        differ = pieces[table_ids.notna() & (table_ids != geometry_ids)]
        for row in differ.itertuples():
            errors.append(
                f"{geo_source}: {row.id} is in {getattr(row, f'{office.column}_geometry_id')} "
                f"but the precinct table puts it in {getattr(row, f'{office.column}_id')} "
                f"({PRECINCT_GEOMETRY_COLUMNS[office.slug]})"
            )
    pieces = pieces.drop(columns=[f"{o.column}_geometry_id" for o in OFFICES])

    demo = inputs.precinct_demographics
    demo_ids = [
        precinct_id(c, w, p)
        for c, w, p in zip(demo["city_town"], demo["ward"], demo["precinct"], strict=True)
    ]
    population = dict(zip(demo_ids, demo["total_population"], strict=True))
    pieces["population"] = [population.get(i) for i in pieces["id"]]
    for piece_id in pieces.loc[pieces["population"].isna(), "id"]:
        errors.append(f"{source_name('precinct_demographics')}: no population for {piece_id}")

    pieces = repair_pieces(gpd.GeoDataFrame(pieces, geometry="geometry", crs=geo.crs))
    pieces["area_m2"] = pieces.geometry.to_crs(EQUAL_AREA_CRS).area
    return pieces.sort_values("id").reset_index(drop=True)


def check_coverage(
    pieces: gpd.GeoDataFrame, expected: dict[str, set[str]], errors: list[str]
) -> None:
    """Each piece belongs to one feature per layer; each feature has a piece.

    `expected` maps each derived layer to the identifiers of its features.
    """
    for layer, column in LAYER_COLUMNS.items():
        unassigned = pieces.loc[pieces[column].isna(), "id"]
        for piece_id in unassigned:
            errors.append(f"coverage: {piece_id} has no {layer} feature")
        present = set(pieces[column].dropna())
        for feature in sorted(expected[layer] - present):
            errors.append(f"coverage: {feature} contains no precinct pieces")
        for feature in sorted(present - expected[layer]):
            errors.append(f"coverage: pieces are assigned to unknown feature {feature}")


def expected_features(inputs: Inputs) -> dict[str, set[str]]:
    expected = {o.slug: {d.id for d in inputs.registry.by_office(o.slug)} for o in OFFICES}
    expected["city-town"] = {municipality_id(c) for c in inputs.city_town_demographics["city_town"]}
    return expected


def check_municipality_count(
    expected: dict[str, set[str]], errors: list[str], count: int = EXPECTED_MUNICIPALITIES
) -> None:
    found = len(expected["city-town"])
    if found != count:
        errors.append(
            f"{source_name('city_town_demographics')}: expected {count} "
            f"cities and towns, found {found}"
        )


def dissolved_areas(pieces: gpd.GeoDataFrame) -> dict[str, dict[str, float]]:
    """Area in square meters of each derived feature, unsimplified, in EPSG:5070."""
    equal_area = pieces[[*LAYER_COLUMNS.values(), "geometry"]].to_crs(EQUAL_AREA_CRS)
    # Reprojection can make pieces that touch themselves at a point invalid.
    equal_area["geometry"] = equal_area.geometry.make_valid()
    areas: dict[str, dict[str, float]] = {}
    for layer, column in LAYER_COLUMNS.items():
        dissolved = equal_area[[column, "geometry"]].dissolve(by=column)
        areas[layer] = {str(k): float(v) for k, v in dissolved.geometry.area.items()}
    return areas


def official_areas(inputs: Inputs) -> dict[str, float]:
    areas: dict[str, float] = {}
    for office in OFFICES:
        geo = inputs.district_geometry[office.slug].to_crs(EQUAL_AREA_CRS)
        dissolved = geo[["district_id", "geometry"]].dissolve(by="district_id")
        areas.update({str(k): float(v) for k, v in dissolved.geometry.area.items()})
    return areas


def check_areas(
    derived: dict[str, dict[str, float]],
    official: dict[str, float],
    gaps: GapTracker,
    errors: list[str],
    tolerance: float = AREA_TOLERANCE,
) -> list[dict]:
    """Compare each derived district with the official 2021 geometry.

    Returns the districts outside the tolerance. Listed gaps are reported;
    any other difference is an error naming the district and both areas.
    """
    outside = []
    for office in OFFICES:
        for district_id, area in sorted(derived[office.slug].items()):
            reference = official.get(district_id)
            if reference is None or reference <= 0:
                errors.append(f"area check: no official area for {district_id}")
                continue
            difference = (area - reference) / reference
            if abs(difference) <= tolerance:
                continue
            detail = (
                f"derived {area / 2_589_988.110336:.2f} sq mi, official "
                f"{reference / 2_589_988.110336:.2f} sq mi ({difference:+.1%})"
            )
            outside.append({"district": district_id, "difference": difference, "detail": detail})
            if gaps.handle("area-mismatch", district_id, detail) is None:
                errors.append(f"area check: {district_id} {detail}")
    return outside


def mapshaper_command() -> list[str]:
    configured = os.environ.get("MAPSHAPER")
    if configured:
        return [configured]
    local = REPO_ROOT / "node_modules" / ".bin" / "mapshaper"
    if local.exists():
        return [str(local)]
    found = shutil.which("mapshaper")
    if found:
        return [found]
    raise RuntimeError("mapshaper not found: run `npm ci` in the repository root")


def build_topology(
    pieces: gpd.GeoDataFrame, out_dir: Path, settings: SimplifySettings = SimplifySettings()
) -> dict[str, Path]:
    """Write boundaries.topojson (five derived layers) and precincts.topojson.

    Both files come from one mapshaper run over the same arcs, with the same
    quantization, so every boundary vertex is also a precinct vertex.
    """
    out_dir = Path(out_dir)
    out_dir.mkdir(parents=True, exist_ok=True)
    fields = list(LAYER_COLUMNS.values())
    web = pieces[["id", *fields, "geometry"]].to_crs(WEB_CRS)
    label = "lx=Math.round(this.innerX*1e5)/1e5, ly=Math.round(this.innerY*1e5)/1e5"
    with tempfile.TemporaryDirectory() as tmp:
        source = Path(tmp) / "pieces.geojson"
        web.to_file(source, driver="GeoJSON")
        raw_boundaries = Path(tmp) / "boundaries.topojson"
        raw_precincts = Path(tmp) / "precincts.topojson"
        command = [
            *mapshaper_command(),
            "-i",
            str(source),
            "name=precinct",
            "-clean",
            f"snap-interval={settings.snap_interval}",
            f"gap-width={settings.gap_width}",
            "close-outer-gaps",
            "-simplify",
            "weighted",
            "keep-shapes",
            f"{settings.retain_percent}%",
        ]
        for layer in DERIVED_LAYERS:
            column = LAYER_COLUMNS[layer]
            command += [
                "-dissolve",
                column,
                "+",
                f"name={layer}",
                "target=precinct",
                "-rename-fields",
                f"id={column}",
                f"target={layer}",
            ]
        all_layers = ",".join(["precinct", *DERIVED_LAYERS])
        command += [
            "-each",
            label,
            f"target={all_layers}",
            "-filter-fields",
            "id,lx,ly",
            f"target={all_layers}",
            "-o",
            str(raw_boundaries),
            "format=topojson",
            f"quantization={settings.quantization}",
            "id-field=id",
            f"target={','.join(DERIVED_LAYERS)}",
            "-o",
            str(raw_precincts),
            "format=topojson",
            f"quantization={settings.quantization}",
            "id-field=id",
            "target=precinct",
        ]
        result = subprocess.run(command, capture_output=True, text=True)
        if result.returncode != 0:
            raise RuntimeError(f"mapshaper failed:\n{result.stderr}")
        written = {
            "boundaries.topojson": _finish_topology(
                raw_boundaries, out_dir / "boundaries.topojson"
            ),
            "precincts.topojson": _finish_topology(raw_precincts, out_dir / "precincts.topojson"),
        }
    return written


def _finish_topology(raw: Path, target: Path) -> Path:
    """Move each feature's id out of its properties and write compact JSON."""
    topology = json.loads(raw.read_text())
    for obj in topology["objects"].values():
        for geometry in obj["geometries"]:
            props = geometry.get("properties") or {}
            props.pop("id", None)
            geometry["properties"] = props
        obj["geometries"].sort(key=lambda g: g["id"])
    target.write_text(json.dumps(topology, separators=(",", ":"), sort_keys=True))
    return target


def layer_of(feature_id: str) -> str:
    return feature_id.split("/", 1)[0]


def office_of(feature_id: str):
    return OFFICES_BY_SLUG.get(layer_of(feature_id))


def membership(pieces: pd.DataFrame) -> pd.DataFrame:
    """The precinct membership table: one row per piece with all five layer ids."""
    return pieces[
        ["id", "city_town", "ward", "precinct", *LAYER_COLUMNS.values(), "population", "area_m2"]
    ].copy()
