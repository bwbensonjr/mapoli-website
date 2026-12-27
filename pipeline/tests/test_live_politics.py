"""Politics, demographics, and summaries in a full build from the published ma-election-db.

Marked live: these tests run the build once against the published inputs.
"""

from collections import Counter

import pytest

from mapoli_data.config import EXPECTED_DISTRICTS, OFFICES
from mapoli_data.demographics import missing_measures
from mapoli_data.geography import membership
from mapoli_data.identity import precinct_id
from mapoli_data.politics import (
    district_pvi,
    national_baseline,
    precinct_presidential,
    recompute_district_pvi,
)

pytestmark = pytest.mark.live

SINCE = "2022-11-08"


@pytest.fixture(scope="module")
def districts(live_output):
    return {d["id"]: d for d in live_output("districts.json")["districts"]}


@pytest.fixture(scope="module")
def histories(live_output):
    out = {}
    for office in OFFICES:
        out[office.slug] = live_output(f"elections/{office.slug}.json")
    return out


def test_every_district_has_an_incumbent_from_its_latest_election(districts, histories):
    assert Counter(d["office"] for d in districts.values()) == EXPECTED_DISTRICTS
    by_district = {k: v for h in histories.values() for k, v in h["districts"].items()}
    for district_id, district in districts.items():
        incumbent = district["incumbent"]
        assert incumbent["name"] and incumbent["party"], district_id
        assert incumbent["elected"] == district["latest_election"]["date"], district_id
        assert by_district[district_id][0] == district["latest_election"], district_id


def test_histories_are_newest_first_and_mark_the_current_boundaries(histories):
    for office in OFFICES:
        history = histories[office.slug]
        assert history["current_boundaries_since"] == SINCE
        assert len(history["districts"]) == EXPECTED_DISTRICTS[office.slug]
        for district_id, elections in history["districts"].items():
            dates = [e["date"] for e in elections]
            assert dates == sorted(dates, reverse=True), district_id
            for election in elections:
                assert election["current_boundaries"] == (election["date"] >= SINCE)


def test_former_us_house_district_10_is_left_out(histories):
    house = histories["us-house"]["districts"]
    assert "us-house/tenth" not in house
    assert len(house) == 9


def test_district_pvi_history_as_published(districts, live_inputs):
    senate = districts["state-senate/first-worcester"]
    assert [h["year"] for h in senate["pvi_history"]] == [2008, 2012, 2016, 2020, 2022, 2024]
    assert senate["pvi"]["value"] == senate["pvi_history"][-1]["value"]
    council = districts["gov-council/first"]
    assert [h["year"] for h in council["pvi_history"]] == [2024]

    published = live_inputs.district_pvi
    latest = published[published["pvi_year"] == 2024].set_index("district_id")
    for district_id, district in districts.items():
        row = latest.loc[district_id]
        assert district["pvi"] == {"value": round(float(row["pvi_n"]), 2), "label": row["pvi"]}


def test_recomputed_district_pvi_matches_ma_election_db(live_inputs, live_pieces):
    national = national_baseline(live_inputs.national_baseline)
    votes = live_inputs.presidential_votes.copy()
    votes["precinct_id"] = [
        precinct_id(c, w, p)
        for c, w, p in zip(votes["city_town"], votes["ward"], votes["precinct"], strict=True)
    ]
    precincts = precinct_presidential(votes, national)
    recomputed = recompute_district_pvi(membership(live_pieces), precincts, national, 2024)
    published = district_pvi(live_inputs.district_pvi)
    assert len(published) == 217
    differences = {
        district_id: (entry["pvi"]["value"], recomputed.get(district_id))
        for district_id, entry in published.items()
        if recomputed.get(district_id) is None
        or abs(recomputed[district_id] - entry["pvi"]["value"]) > 0.05
    }
    assert differences == {}


def test_boston_presidential_history(live_output):
    towns = {m["id"]: m for m in live_output("municipalities.json")["municipalities"]}
    assert len(towns) == 351
    boston = towns["city-town/boston"]
    assert [h["year"] for h in boston["presidential"]] == [2012, 2016, 2020, 2024]
    assert [h["pvi"] is not None for h in boston["presidential"]] == [False, True, True, True]
    assert boston["pvi"] == boston["presidential"][-1]["pvi"]
    assert all(town["pvi"] is not None for town in towns.values())


def test_precinct_history_and_unavailable_pvi(live_output):
    precincts = {p["id"]: p for p in live_output("precincts.json")["precincts"]}
    assert len(precincts) == 2382
    for precinct in precincts.values():
        assert {h["year"] for h in precinct["presidential"]} <= {2016, 2020, 2024}
    groton = precincts["precinct/groton-3a"]  # no 2024 votes upstream
    assert [h["year"] for h in groton["presidential"]] == [2016, 2020]
    assert groton["pvi"] is None
    no_votes = precincts["precinct/boston-8-6a"]  # votes are zero in every year
    assert no_votes["pvi"] is None
    assert all(h["dem_share"] is None for h in no_votes["presidential"])


def test_every_record_has_every_measure_and_a_positive_area(live_output, districts):
    records = {
        "district": list(districts.values()),
        "municipality": live_output("municipalities.json")["municipalities"],
        "precinct": live_output("precincts.json")["precincts"],
    }
    for kind, rows in records.items():
        for record in rows:
            demographics = record["demographics"]
            assert missing_measures(demographics) == [], record["id"]
            assert demographics["area_sq_mi"] > 0, record["id"]
            assert ("density_type" in demographics) == (kind == "district"), record["id"]
    assert all(d["demographics"]["density_type"] for d in districts.values())


def test_every_district_has_a_summary_in_force(districts, live_build):
    as_of = live_build.manifest["as_of"]
    for district_id, district in districts.items():
        assert district["summary"]["text"], district_id
        assert district["summary"]["effective_date"] <= as_of, district_id
