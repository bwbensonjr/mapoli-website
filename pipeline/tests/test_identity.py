import pandas as pd
import pytest

from mapoli_data.config import OFFICES_BY_SLUG
from mapoli_data.identity import (
    District,
    DistrictRegistry,
    IdentityError,
    municipality_id,
    numeric_ordinals,
    ordinal_suffix,
    precinct_id,
    slugify,
)

SENATE = OFFICES_BY_SLUG["state-senate"]
HOUSE = OFFICES_BY_SLUG["us-house"]
REP = OFFICES_BY_SLUG["state-rep"]


@pytest.fixture
def registry():
    table = pd.DataFrame(
        {
            "state_rep": ["Tenth Suffolk", "Thirty-Seventh Middlesex"],
            "state_senate": ["Norfolk & Middlesex", "Berkshire, Hampden, Franklin & Hampshire"],
            "us_house": ["8", "1"],
            "gov_council": ["Eighth", "First"],
        }
    )
    return DistrictRegistry.from_precinct_table(table)


def test_ampersand_and_and_resolve_to_one_district(registry):
    a = registry.resolve(SENATE, "Norfolk & Middlesex", "precinct table")
    b = registry.resolve(SENATE, "Norfolk and Middlesex", "PVI")
    assert a == b
    assert a.id == "state-senate/norfolk-and-middlesex"


def test_numeral_and_ordinal_resolve_to_one_district(registry):
    a = registry.resolve(HOUSE, "8", "precinct table")
    b = registry.resolve(HOUSE, "Eighth", "summaries")
    assert a == b
    assert a.id == "us-house/eighth"


def test_mapoli_slug_for_a_multi_county_senate_district(registry):
    district = registry.resolve(SENATE, "Berkshire, Hampden, Franklin and Hampshire", "PVI")
    assert district.slug == "berkshire-hampden-franklin-and-hampshire"


def test_precinct_identifiers():
    assert precinct_id("Boston", "6", "9") == "precinct/boston-6-9"
    assert precinct_id("Abington", "-", "1") == "precinct/abington-1"
    assert precinct_id("Boston", "6", "12A") == "precinct/boston-6-12a"


def test_municipality_identifiers():
    assert municipality_id("Lowell") == "city-town/lowell"
    assert municipality_id("North Attleborough") == "city-town/north-attleborough"
    assert municipality_id("Manchester-by-the-Sea") == "city-town/manchester-by-the-sea"


def test_unmappable_name_names_the_file_and_the_value(registry):
    with pytest.raises(IdentityError, match=r"district_pvi\.csv\.gz.*'Norfolk and Bristol'"):
        registry.resolve(SENATE, "Norfolk and Bristol", "district_pvi.csv.gz")


def test_slug_follows_mapoli_district_slug():
    assert slugify("Barnstable, Dukes and Nantucket") == "barnstable-dukes-and-nantucket"
    assert slugify("Norfolk & Middlesex") == "norfolk-and-middlesex"
    assert slugify("Thirty-Seventh Middlesex") == "thirty-seventh-middlesex"
    assert slugify("8") == "eighth"


def test_display_names():
    rep = District("state-rep", "Tenth Suffolk")
    assert rep.short_name == "10th Suffolk"
    assert rep.full_name == "Tenth Suffolk"
    assert District("state-rep", "Thirty-Seventh Middlesex").short_name == "37th Middlesex"
    house = District("us-house", "Eighth")
    assert house.full_name == "Eighth District"
    assert house.short_name == "8th District"
    assert numeric_ordinals("Cape and Islands") == "Cape and Islands"


def test_ordinal_suffixes():
    assert [ordinal_suffix(n) for n in (1, 2, 3, 4, 11, 12, 13, 21, 22, 23, 37)] == [
        "1st",
        "2nd",
        "3rd",
        "4th",
        "11th",
        "12th",
        "13th",
        "21st",
        "22nd",
        "23rd",
        "37th",
    ]


def test_elections_for_former_districts_are_not_found(registry):
    assert registry.lookup(HOUSE, "10") is None
    assert registry.lookup(REP, "Tenth Suffolk") is not None
