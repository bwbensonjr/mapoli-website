"""Inputs, offices, and layers: the fixed facts the pipeline is built around."""

from dataclasses import dataclass

BASE_URL = "https://bwbensonjr.github.io/ma-election-db/data/"

# The redistricting cycle whose districts and precincts the atlas draws.
REDISTRICTING_YEAR = 2021

# Raised when a field in a published data file is removed or renamed.
SCHEMA_VERSION = 1


@dataclass(frozen=True)
class Input:
    key: str
    path: str
    label: str

    def url(self, base_url: str = BASE_URL) -> str:
        return base_url.rstrip("/") + "/" + self.path


INPUTS: tuple[Input, ...] = (
    Input("election_summaries", "ma_general_election_summaries.csv.gz", "election summaries"),
    Input("district_pvi", "pvi/ma_district_pvi.csv.gz", "district PVI"),
    Input(
        "district_demographics",
        "demographics/ma_district_demographics.csv.gz",
        "district demographics",
    ),
    Input(
        "city_town_demographics",
        "demographics/ma_city_town_demographics.csv.gz",
        "city and town demographics",
    ),
    Input(
        "precinct_demographics",
        "demographics/ma_precinct_demographics.csv.gz",
        "precinct demographics",
    ),
    Input(
        "precinct_district", "precinct/ma_precinct_district.csv.gz", "precinct-to-district table"
    ),
    Input(
        "precinct_presidential_vote",
        "precinct/ma_precinct_presidential_vote.csv.gz",
        "precinct presidential votes",
    ),
    Input(
        "national_presidential_baseline",
        "precinct/ma_national_presidential_baseline.csv",
        "national presidential totals",
    ),
    Input("district_summaries", "district_summaries.csv", "district summaries"),
    Input("geometry_state_rep", "geometry/2021/house2021.geojson", "State Rep geometry"),
    Input("geometry_state_senate", "geometry/2021/senate2021.geojson", "State Senate geometry"),
    Input(
        "geometry_gov_council",
        "geometry/2021/govcouncil2021.geojson",
        "Governor's Council geometry",
    ),
    Input("geometry_us_house", "geometry/2021/congressma118.geojson", "U.S. House geometry"),
    Input("geometry_precinct", "geometry/2021/wards_pcts_subs_2022.geojson", "precinct geometry"),
)

INPUTS_BY_KEY = {i.key: i for i in INPUTS}


@dataclass(frozen=True)
class Office:
    slug: str
    name: str
    column: str
    geometry_key: str
    number_names: bool  # districts are named only by a number ("Eighth"), not a place


OFFICES: tuple[Office, ...] = (
    Office("state-rep", "State Representative", "state_rep", "geometry_state_rep", False),
    Office("state-senate", "State Senate", "state_senate", "geometry_state_senate", False),
    Office("gov-council", "Governor's Council", "gov_council", "geometry_gov_council", True),
    Office("us-house", "U.S. House", "us_house", "geometry_us_house", True),
)

OFFICES_BY_SLUG = {o.slug: o for o in OFFICES}
OFFICES_BY_NAME = {o.name: o for o in OFFICES}

# Every layer the atlas draws, in the order the app lists them.
LAYERS: tuple[str, ...] = (
    "precinct",
    "city-town",
    "state-rep",
    "state-senate",
    "gov-council",
    "us-house",
)

# The five layers built by dissolving precinct pieces.
DERIVED_LAYERS: tuple[str, ...] = LAYERS[1:]

# Expected feature counts for the 2021 cycle, used by the checks.
EXPECTED_DISTRICTS = {"state-rep": 160, "state-senate": 40, "gov-council": 8, "us-house": 9}
EXPECTED_MUNICIPALITIES = 351

SQ_METERS_PER_SQ_MILE = 2_589_988.110336

# Area tolerance for derived districts against the official geometry.
AREA_TOLERANCE = 0.01

# Allowed gap between recomputed and published 2024 district PVI, in points.
PVI_TOLERANCE = 0.05
