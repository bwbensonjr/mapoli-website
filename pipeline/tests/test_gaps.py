import pytest

from mapoli_data.gaps import Gap, GapError, GapTracker, load_known_gaps


def tracker():
    return GapTracker(
        [
            Gap(
                id="boston-6-12a",
                kind="precinct-missing-from-table",
                records=("precinct/boston-6-12a",),
                treatment="exclude",
                reason="no table row",
            ),
            Gap(
                id="chelmsford-5a-5b",
                kind="area-mismatch",
                records=("state-rep/second-middlesex", "state-rep/sixteenth-middlesex"),
                treatment="accept",
                reason="swapped assignments",
            ),
        ]
    )


def test_a_listed_gap_applies_and_is_reported():
    gaps = tracker()
    gap = gaps.handle("precinct-missing-from-table", "precinct/boston-6-12a", "no table row")
    assert gap is not None and gap.treatment == "exclude"
    gaps.raise_if_unlisted()
    report = gaps.report()
    assert [r["id"] for r in report] == ["boston-6-12a"]
    assert report[0]["records"] == [{"record": "precinct/boston-6-12a", "detail": "no table row"}]


def test_an_unlisted_gap_fails_and_names_the_record():
    gaps = tracker()
    assert (
        gaps.handle("precinct-missing-from-table", "precinct/boston-9-9a", "no table row") is None
    )
    with pytest.raises(GapError, match="precinct/boston-9-9a"):
        gaps.raise_if_unlisted()


def test_a_kind_must_match_as_well_as_the_record():
    gaps = tracker()
    assert gaps.handle("area-mismatch", "precinct/boston-6-12a", "1.2%") is None


def test_a_stale_entry_warns_but_does_not_fail():
    gaps = tracker()
    gaps.handle("precinct-missing-from-table", "precinct/boston-6-12a", "no table row")
    gaps.raise_if_unlisted()
    warnings = gaps.stale_warnings()
    assert warnings == ["known gap chelmsford-5a-5b no longer occurs; the entry can be removed"]


def test_a_partly_stale_entry_names_the_records_that_no_longer_apply():
    gaps = tracker()
    gaps.handle("precinct-missing-from-table", "precinct/boston-6-12a", "no table row")
    gaps.handle("area-mismatch", "state-rep/second-middlesex", "2.6%")
    assert gaps.stale_warnings() == [
        "known gap chelmsford-5a-5b no longer applies to state-rep/sixteenth-middlesex"
    ]


def test_the_reviewed_list_loads():
    gaps = {g.id: g for g in load_known_gaps()}
    assert gaps["boston-6-12a"].treatment == "exclude"
    assert set(gaps) == {"boston-6-12a"}
