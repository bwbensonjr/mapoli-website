"""Incumbents, election histories, and PVI, on hand-built fixtures."""

import pandas as pd
import pytest

from mapoli_data.politics import (
    build_elections,
    district_pvi,
    former_members,
    incumbent_of,
    municipality_presidential,
    precinct_presidential,
    pvi_for_year,
    pvi_label,
    pvi_value,
)

ROLES = ("dem", "gop", "third_party", "write_in")
ROLE_PARTY = {"dem": "Democratic", "gop": "Republican"}
DISTRICT = "state-rep/first-testing"


def candidate(cid, name, votes, percent, city_town="Testville", party=None):
    return {
        "id": cid,
        "name": name,
        "votes": votes,
        "percent": percent,
        "city_town": city_town,
        "party": party,
    }


def election(
    election_id: int,
    date: str,
    winner: str,
    *,
    district_id: str | None = DISTRICT,
    special: bool = False,
    **candidates: dict,
) -> dict:
    """One general_election row, shaped like ma-election-db's election summaries."""
    row = {
        "office": "State Representative",
        "district": "First Testing",
        "district_id": district_id,
        "election_id": election_id,
        "election_date": date,
        "is_special": int(special),
        "total_votes": sum(c["votes"] for c in candidates.values()),
    }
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


ALICE = candidate(11, "Alice Adams", 6000, 0.6)
BOB = candidate(12, "Bob Brown", 4000, 0.4)
CAROL = candidate(13, "Carol Cole", 2000, 0.45)


# --- Incumbents (4.1) ------------------------------------------------------------


def test_special_election_after_a_regular_one_sets_the_incumbent():
    results = build_elections(
        pd.DataFrame(
            [
                election(1, "2022-11-08", "dem", dem=ALICE, gop=BOB),
                election(
                    2,
                    "2024-03-05",
                    "gop",
                    special=True,
                    dem=CAROL,
                    gop=candidate(12, "Bob Brown", 2400, 0.55),
                ),
            ]
        )
    )
    latest = results.latest(DISTRICT)
    assert latest["date"] == "2024-03-05"
    assert incumbent_of(latest) == {
        "name": "Bob Brown",
        "party": "Republican",
        "party_code": "R",
        "city_town": "Testville",
        "elected": "2024-03-05",
        "special": True,
    }


def test_regular_election_after_a_special_one_sets_the_incumbent():
    results = build_elections(
        pd.DataFrame(
            [
                election(1, "2022-11-08", "dem", dem=ALICE, gop=BOB),
                election(2, "2024-03-05", "gop", special=True, dem=CAROL, gop=BOB),
                election(3, "2024-11-05", "dem", dem=CAROL, gop=BOB),
            ]
        )
    )
    incumbent = incumbent_of(results.latest(DISTRICT))
    assert (incumbent["name"], incumbent["elected"], incumbent["special"]) == (
        "Carol Cole",
        "2024-11-05",
        False,
    )


def test_on_the_same_date_the_regular_election_counts_as_later():
    results = build_elections(
        pd.DataFrame(
            [
                election(1, "2022-11-08", "dem", dem=ALICE, gop=BOB),
                election(3, "2024-11-05", "dem", dem=CAROL, gop=BOB),
                election(2, "2024-11-05", "gop", special=True, dem=ALICE, gop=BOB),
            ]
        )
    )
    assert results.latest(DISTRICT)["special"] is False
    assert results.latest(DISTRICT)["winner"]["name"] == "Carol Cole"


def test_a_district_without_elections_has_no_latest_election():
    results = build_elections(pd.DataFrame([election(1, "2022-11-08", "dem", dem=ALICE)]))
    assert results.latest("state-rep/second-testing") is None


# --- Former members ------------------------------------------------------------


def test_former_members_leave_out_the_incumbent_and_merge_stints():
    # Alice wins, Bob takes the seat, Alice wins it back, then Carol holds it.
    results = build_elections(
        pd.DataFrame(
            [
                election(1, "2016-11-08", "dem", dem=ALICE, gop=BOB),
                election(2, "2018-11-06", "gop", dem=ALICE, gop=BOB),
                election(3, "2020-11-03", "dem", dem=ALICE, gop=BOB),
                election(4, "2022-11-08", "dem", dem=CAROL),
                election(5, "2024-11-05", "dem", dem=CAROL),
            ]
        )
    )
    history = results.by_district[DISTRICT]
    members = former_members(history, incumbent_of(history[0])["name"])
    assert members == [
        {
            "name": "Alice Adams",
            "party_code": "D",
            "first_won": "2016-11-08",
            "last_won": "2020-11-03",
            "current_boundaries": False,
        },
        {
            "name": "Bob Brown",
            "party_code": "R",
            "first_won": "2018-11-06",
            "last_won": "2018-11-06",
            "current_boundaries": False,
        },
    ]


def test_former_member_who_won_under_the_current_boundaries():
    results = build_elections(
        pd.DataFrame(
            [
                election(1, "2020-11-03", "dem", dem=ALICE),
                election(2, "2022-11-08", "dem", dem=ALICE),
                election(3, "2024-11-05", "gop", gop=BOB),
            ]
        )
    )
    history = results.by_district[DISTRICT]
    (alice,) = former_members(history, "Bob Brown")
    assert alice["first_won"] == "2020-11-03"
    assert alice["last_won"] == "2022-11-08"
    assert alice["current_boundaries"] is True


def test_sole_winner_has_no_former_members():
    results = build_elections(pd.DataFrame([election(1, "2022-11-08", "dem", dem=ALICE)]))
    history = results.by_district[DISTRICT]
    assert former_members(history, "Alice Adams") == []


# --- Election histories (4.2) ----------------------------------------------------


@pytest.fixture
def history():
    rows = [
        election(1, "2020-11-03", "dem", dem=ALICE, gop=BOB),
        election(2, "2022-11-08", "dem", dem=ALICE),
        election(
            3,
            "2024-03-05",
            "gop",
            special=True,
            dem=CAROL,
            gop=BOB,
            third_party=candidate(14, "Dana Doe", 300, 0.05, party="Libertarian"),
        ),
        election(4, "2024-11-05", "dem", dem=CAROL, gop=BOB),
        election(4, "2024-11-05", "dem", dem=CAROL, gop=BOB),  # duplicated upstream
        election(5, "2018-11-06", "dem", district_id=None, dem=ALICE),  # former district
    ]
    return build_elections(pd.DataFrame(rows))


def test_history_is_newest_first_and_marks_the_current_boundaries(history):
    assert history.since == "2022-11-08"
    elections = history.by_district[DISTRICT]
    assert [e["date"] for e in elections] == [
        "2024-11-05",
        "2024-03-05",
        "2022-11-08",
        "2020-11-03",
    ]
    assert [e["current_boundaries"] for e in elections] == [True, True, True, False]
    assert [e["special"] for e in elections] == [False, True, False, False]


def test_history_records_the_winner_and_each_party(history):
    special = history.by_district[DISTRICT][1]
    assert special["winner"]["name"] == "Bob Brown"
    assert special["winner"]["role"] == "gop"
    assert special["winner"]["party_code"] == "R"
    assert special["dem"] == {
        "name": "Carol Cole",
        "party": "Democratic",
        "city_town": "Testville",
        "votes": 2000,
        "percent": 0.45,
    }
    assert special["third_party"]["party"] == "Libertarian"
    assert special["total_votes"] == 6300


def test_history_leaves_a_party_without_a_candidate_empty(history):
    uncontested = history.by_district[DISTRICT][2]
    assert uncontested["gop"] is None
    assert uncontested["third_party"] is None


def test_history_drops_former_districts(history):
    assert list(history.by_district) == [DISTRICT]


def test_write_in_winner_has_no_party():
    write_in = candidate(15, "Erin Eve", 900, 0.9)
    results = build_elections(
        pd.DataFrame([election(1, "2022-11-08", "write_in", write_in=write_in)])
    )
    winner = results.latest(DISTRICT)["winner"]
    assert (winner["role"], winner["party"], winner["party_code"]) == ("write_in", "Other", "O")


# --- District PVI as published (4.3) ----------------------------------------------


def test_district_pvi_and_history_are_published_as_is():
    senate = "state-senate/first-testing"
    published = [
        (2008, 6.2, "D+6"),
        (2012, 7.9, "D+8"),
        (2016, 9.1, "D+9"),
        (2020, 10.4, "D+10"),
        (2022, 11.0, "D+11"),
        # ma-election-db labels with R's round(), which rounds 2.5 to 2: keep its label.
        (2024, 2.5, "D+2"),
    ]
    rows = [(senate, year, value, label) for year, value, label in published]
    rows += [("gov-council/first", 2024, -1.2, "R+1"), (None, 2008, 3.0, "D+3")]
    pvi = pd.DataFrame(rows, columns=["district_id", "pvi_year", "pvi_n", "pvi"])

    out = district_pvi(pvi)
    assert sorted(out) == ["gov-council/first", senate]
    assert out[senate]["pvi"] == {"value": 2.5, "label": "D+2"}
    assert out[senate]["pvi_year"] == 2024
    history = out[senate]["pvi_history"]
    assert [h["year"] for h in history] == [2008, 2012, 2016, 2020, 2022, 2024]
    assert [h["current_boundaries"] for h in history] == [False] * 4 + [True] * 2
    assert out["gov-council/first"]["pvi_history"] == [
        {"year": 2024, "value": -1.2, "label": "R+1", "current_boundaries": True}
    ]


# --- Town and precinct PVI (4.4) -----------------------------------------------------

NATIONAL = {2012: (500.0, 500.0), 2016: (450.0, 550.0), 2020: (510.0, 490.0), 2024: (490.0, 510.0)}


def test_pvi_value_by_hand():
    # Local: (600 + 550) / 2000 = 0.575. National: (500 + 450) / 2000 = 0.475.
    dem = {2012: 600.0, 2016: 550.0}
    gop = {2012: 400.0, 2016: 450.0}
    assert pvi_value(dem, gop, NATIONAL, 2016) == pytest.approx(10.0)
    # Local: 478 / 1000 = 0.478, so 0.3 points above the national 0.475.
    dem = {2012: 239.0, 2016: 239.0}
    gop = {2012: 261.0, 2016: 261.0}
    value = pvi_value(dem, gop, NATIONAL, 2016)
    assert value == pytest.approx(0.3)
    assert pvi_label(value) == "EVEN"


@pytest.mark.parametrize(
    ("value", "label"),
    [
        (0.3, "EVEN"),
        (-0.3, "EVEN"),
        (0.49, "EVEN"),
        (0.5, "D+1"),
        (-0.5, "R+1"),
        (2.5, "D+3"),
        (-7.5, "R+8"),
        (10.0, "D+10"),
        (-14.49, "R+14"),
        (None, None),
    ],
)
def test_pvi_label_rounds_half_up(value, label):
    assert pvi_label(value) == label


def test_missing_votes_make_the_pvi_unavailable():
    assert pvi_value({2020: 100.0}, {2020: 90.0}, NATIONAL, 2024) is None
    assert (
        pvi_value({2020: 100.0, 2024: float("nan")}, {2020: 90.0, 2024: 80.0}, NATIONAL, 2024)
        is None
    )


def votes(rows):
    return pd.DataFrame(
        rows,
        columns=[
            "redistricting_year",
            "election_year",
            "city_town",
            "precinct_id",
            "dem_votes",
            "gop_votes",
        ],
    )


def test_town_pvi_sums_its_precincts():
    frame = votes(
        [
            (2021, 2020, "Testville", "precinct/testville-1", 300.0, 200.0),
            (2021, 2024, "Testville", "precinct/testville-1", 280.0, 220.0),
            (2021, 2020, "Testville", "precinct/testville-2", 100.0, 100.0),
            (2021, 2024, "Testville", "precinct/testville-2", 90.0, 110.0),
        ]
    )
    town = municipality_presidential(frame, NATIONAL)["Testville"]
    latest = town[-1]
    # (400 + 370) / 1400 = 0.55 against the national (510 + 490) / 2000 = 0.5.
    assert (latest["year"], latest["dem_votes"], latest["gop_votes"]) == (2024, 370.0, 330.0)
    assert latest["dem_share"] == pytest.approx(370 / 700)
    assert latest["pvi"]["value"] == pytest.approx(5.0)
    assert latest["pvi"]["label"] == "D+5"


def test_town_history_takes_2012_from_the_earlier_precinct_map():
    frame = votes(
        [
            (2011, 2012, "Testville", "precinct/testville-1", 610.0, 390.0),
            (2011, 2016, "Testville", "precinct/testville-1", 999.0, 1.0),  # superseded
            (2021, 2016, "Testville", "precinct/testville-1", 560.0, 440.0),
            (2021, 2020, "Testville", "precinct/testville-1", 590.0, 410.0),
            (2021, 2024, "Testville", "precinct/testville-1", 570.0, 430.0),
        ]
    )
    town = municipality_presidential(frame, NATIONAL)["Testville"]
    assert [h["year"] for h in town] == [2012, 2016, 2020, 2024]
    assert town[0]["pvi"] is None  # no 2008 to pair with
    assert town[1]["dem_votes"] == 560.0
    # 2016: (610 + 560) / 2000 = 0.585 against (500 + 450) / 2000 = 0.475.
    assert town[1]["pvi"]["value"] == pytest.approx(11.0)
    assert all(h["pvi"] is not None for h in town[1:])


def test_precinct_without_votes_has_no_pvi():
    frame = votes(
        [
            (2021, 2016, "Testville", "precinct/testville-1", 50.0, 50.0),
            (2021, 2020, "Testville", "precinct/testville-1", 60.0, 40.0),
            (2021, 2024, "Testville", "precinct/testville-1", 55.0, 45.0),
            (2021, 2016, "Testville", "precinct/testville-2", 20.0, 30.0),
            (2021, 2020, "Testville", "precinct/testville-2", 25.0, 25.0),
            (2021, 2024, "Testville", "precinct/testville-2", float("nan"), float("nan")),
        ]
    )
    precincts = precinct_presidential(frame, NATIONAL)
    complete = precincts["precinct/testville-1"]
    assert [h["year"] for h in complete] == [2016, 2020, 2024]
    assert complete[0]["pvi"] is None  # 2016 needs 2012, from the earlier map
    assert pvi_for_year(complete, 2024)["value"] == pytest.approx(7.5)
    missing = precincts["precinct/testville-2"]
    assert [h["year"] for h in missing] == [2016, 2020]
    assert pvi_for_year(missing, 2024) is None
