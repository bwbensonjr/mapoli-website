"""A small synthetic atlas: three towns, five precinct pieces, two districts per office.

Pieces, in meters east and north of a point in Massachusetts State Plane:

    y=2000 +--------+--------+-----------------+
           | Beta   | Beta   | Gamma 1         |
           | 1-1    | 1-2    | (U-shaped, open |
    y=1000 +--------+--------+   to the east;  |
           | Alpha  | Alpha  |   its centroid  |
           | 1      | 2      |   is outside)   |
    y=0    +--------+--------+-----------------+
           x=0      1000     2000              3000

Edges are densified with collinear vertices, which simplification removes
first, so the notch of the U survives the build's simplification.
"""

import geopandas as gpd
from shapely import affinity, segmentize
from shapely.geometry import Polygon, box

X0, Y0 = 230_000, 900_000

U_SHAPE = Polygon(
    [
        (2000, 0),
        (3000, 0),
        (3000, 700),
        (2300, 700),
        (2300, 1300),
        (3000, 1300),
        (3000, 2000),
        (2000, 2000),
    ]
)

FIRST_REP = "state-rep/first-fixture"
SECOND_REP = "state-rep/second-fixture"
BIG_SENATE = "state-senate/fixture-and-test"
SMALL_SENATE = "state-senate/test"

PIECES = [
    {
        "id": "precinct/alpha-1",
        "town": "Alpha",
        "ward": "-",
        "precinct": "1",
        "shape": box(0, 0, 1000, 1000),
        "population": 1000.0,
        "districts": (FIRST_REP, BIG_SENATE, "gov-council/first", "us-house/first"),
    },
    {
        "id": "precinct/alpha-2",
        "town": "Alpha",
        "ward": "-",
        "precinct": "2",
        "shape": box(1000, 0, 2000, 1000),
        "population": 3000.0,
        "districts": (FIRST_REP, BIG_SENATE, "gov-council/first", "us-house/second"),
    },
    {
        "id": "precinct/beta-1-1",
        "town": "Beta",
        "ward": "1",
        "precinct": "1",
        "shape": box(0, 1000, 1000, 2000),
        "population": 2000.0,
        "districts": (FIRST_REP, BIG_SENATE, "gov-council/second", "us-house/first"),
    },
    {
        "id": "precinct/beta-1-2",
        "town": "Beta",
        "ward": "1",
        "precinct": "2",
        "shape": box(1000, 1000, 2000, 2000),
        "population": 2000.0,
        "districts": (SECOND_REP, BIG_SENATE, "gov-council/second", "us-house/second"),
    },
    {
        "id": "precinct/gamma-1",
        "town": "Gamma",
        "ward": "-",
        "precinct": "1",
        "shape": U_SHAPE,
        "population": 500.0,
        "districts": (SECOND_REP, SMALL_SENATE, "gov-council/second", "us-house/second"),
    },
]

EXPECTED = {
    "precinct": {p["id"] for p in PIECES},
    "city-town": {"city-town/alpha", "city-town/beta", "city-town/gamma"},
    "state-rep": {FIRST_REP, SECOND_REP},
    "state-senate": {BIG_SENATE, SMALL_SENATE},
    "gov-council": {"gov-council/first", "gov-council/second"},
    "us-house": {"us-house/first", "us-house/second"},
}


def pieces() -> gpd.GeoDataFrame:
    rows = []
    for piece in PIECES:
        rep, senate, council, house = piece["districts"]
        shape = affinity.translate(segmentize(piece["shape"], 25), X0, Y0)
        rows.append(
            {
                "id": piece["id"],
                "city_town": piece["town"],
                "ward": piece["ward"],
                "precinct": piece["precinct"],
                "city_town_id": f"city-town/{piece['town'].lower()}",
                "state_rep_id": rep,
                "state_senate_id": senate,
                "gov_council_id": council,
                "us_house_id": house,
                "population": piece["population"],
                "area_m2": piece["shape"].area,
                "geometry": shape,
            }
        )
    return gpd.GeoDataFrame(rows, geometry="geometry", crs="EPSG:26986")
