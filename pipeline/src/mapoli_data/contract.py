"""The published data contract: one pydantic model per data file.

`mapoli-data schema` exports these models as JSON Schema to
contract/atlas-data.schema.json, and `npm run types` generates the app's
src/lib/data/types.ts from it. CI regenerates both and fails on a difference.
Raise SCHEMA_VERSION in config.py when a field is removed or renamed.
"""

import json
from pathlib import Path
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field
from pydantic.json_schema import GenerateJsonSchema, models_json_schema

LayerId = Literal["precinct", "city-town", "state-rep", "state-senate", "gov-council", "us-house"]
OfficeId = Literal["state-rep", "state-senate", "gov-council", "us-house"]
PartyCode = Literal["D", "R", "O"]


class Model(BaseModel):
    model_config = ConfigDict(extra="forbid")


# --- Shared parts --------------------------------------------------------------


class Pvi(Model):
    """Partisan Voting Index."""

    value: float = Field(description="Points of partisan lean; positive leans Democratic.")
    label: str = Field(description='"D+15", "R+3", or "EVEN".')


class PviYear(Model):
    year: int
    value: float
    label: str
    current_boundaries: bool = Field(
        description="False for years that describe the same-named district before the "
        "redistricting year."
    )


class Demographics(Model):
    """ACS measures. Shares are fractions from 0 to 1; any measure may be null."""

    population: int | None
    area_sq_mi: float | None
    median_household_income: int | None
    median_age: float | None
    below_poverty: float | None
    college_degree: float | None
    white_working_class: float | None
    minority: float | None
    white: float | None
    black: float | None
    asian: float | None
    hispanic: float | None


class DistrictDemographics(Demographics):
    density_type: str | None


class Candidate(Model):
    name: str
    party: str
    city_town: str | None
    votes: int | None
    percent: float | None = Field(description="Share of the vote, from 0 to 1.")


class Winner(Candidate):
    party_code: PartyCode
    role: Literal["dem", "gop", "third_party", "write_in", "other"] = Field(
        description="Which candidate column the winner is in."
    )


class Election(Model):
    date: str = Field(description="ISO date.")
    special: bool
    current_boundaries: bool
    total_votes: int | None
    winner: Winner
    dem: Candidate | None
    gop: Candidate | None
    third_party: Candidate | None


class PresidentialYear(Model):
    year: int
    dem_votes: int
    gop_votes: int
    dem_share: float | None = Field(description="Democratic share of the two-party vote.")
    pvi: Pvi | None = Field(description="Null when there is no earlier election to pair with.")


# --- districts.json ------------------------------------------------------------


class Incumbent(Model):
    name: str
    party: str
    party_code: PartyCode
    city_town: str | None
    elected: str = Field(description="Date of the election the incumbent last won.")
    special: bool


class FormerMember(Model):
    """Someone other than the incumbent who won an election for the district."""

    name: str
    party_code: PartyCode
    first_won: str = Field(description="Date of the first election they won for the district.")
    last_won: str = Field(description="Date of the last election they won for the district.")
    current_boundaries: bool = Field(
        description="True when any of those wins was under the current boundaries."
    )


class Summary(Model):
    text: str
    effective_date: str


class DistrictCounts(Model):
    municipalities: int
    precincts: int


class District(Model):
    id: str = Field(description='Layer and slug, e.g. "state-rep/tenth-suffolk".')
    office: OfficeId
    number: int = Field(description="Official order within the office.")
    name: str = Field(description='Formal name, e.g. "Tenth Suffolk" or "Eighth District".')
    short_name: str = Field(description='e.g. "10th Suffolk" or "8th District".')
    incumbent: Incumbent
    former_members: list[FormerMember] = Field(
        description="Earlier winners other than the incumbent, newest last win first."
    )
    latest_election: Election
    pvi: Pvi
    pvi_history: list[PviYear]
    summary: Summary = Field(description="The summary in force on the run date.")
    demographics: DistrictDemographics
    counts: DistrictCounts


class Office(Model):
    id: OfficeId
    name: str
    district_count: int
    current_boundaries_since: str = Field(
        description="First regular election held under the current boundaries."
    )


class DistrictsFile(Model):
    schema_version: int
    census_year: int
    pvi_year: int
    offices: list[Office]
    districts: list[District]


# --- municipalities.json -------------------------------------------------------


class MunicipalityCounts(Model):
    precincts: int
    state_rep: int
    state_senate: int
    gov_council: int
    us_house: int


class Municipality(Model):
    id: str
    name: str
    county: str | None
    pvi: Pvi = Field(description="PVI for the file's pvi_year.")
    presidential: list[PresidentialYear]
    demographics: Demographics
    counts: MunicipalityCounts


class MunicipalitiesFile(Model):
    schema_version: int
    census_year: int
    pvi_year: int
    municipalities: list[Municipality]


# --- overlaps.json -------------------------------------------------------------


class OverlapRow(Model):
    a: str
    b: str
    precincts: int = Field(description="Precinct pieces the two features share.")
    population: int
    share_of_a: float | None = Field(description="Shared population over a's population.")
    share_of_b: float | None = Field(description="Shared population over b's population.")
    a_within_b: bool = Field(description="Every precinct piece of a is in b.")
    b_within_a: bool


class OverlapPair(Model):
    a_layer: LayerId
    b_layer: LayerId
    rows: list[OverlapRow]


class OverlapsFile(Model):
    schema_version: int
    census_year: int
    pairs: list[OverlapPair]


# --- precincts.json ------------------------------------------------------------


class PrecinctDistricts(Model):
    state_rep: str
    state_senate: str
    gov_council: str
    us_house: str


class Precinct(Model):
    id: str
    municipality: str = Field(description="City or town identifier.")
    city_town: str
    ward: str | None = Field(description="Null in towns without wards.")
    precinct: str
    name: str = Field(description='e.g. "Boston Ward 6 Precinct 9".')
    short_name: str = Field(description='e.g. "6-9", or "1" without a ward.')
    districts: PrecinctDistricts
    pvi: Pvi | None = Field(description="Null when a presidential year has no votes.")
    presidential: list[PresidentialYear]
    demographics: Demographics


class PrecinctsFile(Model):
    schema_version: int
    census_year: int
    pvi_year: int
    precincts: list[Precinct]


# --- elections/<office>.json -----------------------------------------------------


class OfficeElectionsFile(Model):
    schema_version: int
    office: OfficeId
    current_boundaries_since: str
    districts: dict[str, list[Election]] = Field(description="Newest first, by district id.")


# --- boundaries.topojson and precincts.topojson ----------------------------------


class LabelPoint(Model):
    lx: float = Field(description="Longitude of a point inside the feature.")
    ly: float = Field(description="Latitude of a point inside the feature.")


class TopologyGeometry(Model):
    type: Literal["Polygon", "MultiPolygon"]
    id: str
    arcs: list = Field(description="Arc indexes, nested as in TopoJSON.")
    properties: LabelPoint


class TopologyObject(Model):
    type: Literal["GeometryCollection"]
    geometries: list[TopologyGeometry]


class TopologyTransform(Model):
    scale: tuple[float, float]
    translate: tuple[float, float]


class TopologyFile(Model):
    type: Literal["Topology"]
    transform: TopologyTransform
    arcs: list[list[tuple[int, int]]]
    objects: dict[str, TopologyObject]


# --- manifest.json -------------------------------------------------------------


class ManifestInput(Model):
    key: str
    label: str
    url: str
    sha256: str
    size: int


class ManifestOutput(Model):
    path: str
    sha256: str
    size: int


class GapRecord(Model):
    record: str
    detail: str


class AppliedGap(Model):
    id: str
    kind: str
    treatment: str
    reason: str
    upstream: str | None
    records: list[GapRecord]


class Manifest(Model):
    schema_version: int
    built_at: str = Field(description="UTC time of the build; the only time in the outputs.")
    as_of: str = Field(description="Run date that chose the summaries in force.")
    pipeline_version: str = Field(description="Commit of the repository that built the data.")
    source: str = Field(description="Base URL of the published ma-election-db.")
    redistricting_year: int
    pvi_year: int
    census_year: int
    presidential_years: list[int]
    latest_election_date: str
    summary_digest: str
    inputs: list[ManifestInput]
    outputs: list[ManifestOutput]
    known_gaps: list[AppliedGap]
    warnings: list[str]


# File name (or pattern) -> model.
FILE_MODELS: dict[str, type[Model]] = {
    "manifest.json": Manifest,
    "districts.json": DistrictsFile,
    "municipalities.json": MunicipalitiesFile,
    "overlaps.json": OverlapsFile,
    "precincts.json": PrecinctsFile,
    "elections/<office>.json": OfficeElectionsFile,
    "boundaries.topojson": TopologyFile,
    "precincts.topojson": TopologyFile,
}

_ROOT_FIELDS = {
    "manifest": Manifest,
    "districts": DistrictsFile,
    "municipalities": MunicipalitiesFile,
    "overlaps": OverlapsFile,
    "precincts": PrecinctsFile,
    "elections": OfficeElectionsFile,
    "topology": TopologyFile,
}


def model_for(path: str) -> type[Model]:
    if path.startswith("elections/"):
        return OfficeElectionsFile
    return FILE_MODELS[path]


class _ModelTitlesOnly(GenerateJsonSchema):
    """Titles on models only. A titled field becomes a named TypeScript alias
    (`Name1`, `Date`, ...), so fields stay untitled and their types inline."""

    def field_title_should_be_set(self, schema) -> bool:
        return False


def json_schema() -> dict:
    """One JSON Schema whose root names every file's model, so all types are reachable."""
    _, schema = models_json_schema(
        [(model, "validation") for model in _ROOT_FIELDS.values()],
        ref_template="#/$defs/{model}",
        schema_generator=_ModelTitlesOnly,
    )
    return {
        "$schema": "https://json-schema.org/draft/2020-12/schema",
        "title": "AtlasData",
        "description": "Every data file the atlas loads, keyed by kind. Generated from "
        "pipeline/src/mapoli_data/contract.py; do not edit.",
        "type": "object",
        "properties": {
            name: {"$ref": f"#/$defs/{model.__name__}"} for name, model in _ROOT_FIELDS.items()
        },
        "required": list(_ROOT_FIELDS),
        "additionalProperties": False,
        "$defs": schema["$defs"],
    }


def write_schema(path: Path) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(json.dumps(json_schema(), indent=2, sort_keys=True) + "\n")
