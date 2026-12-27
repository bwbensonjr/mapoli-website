"""The district summary in force on the run date, and the digest the check uses."""

from datetime import date

import pandas as pd

from mapoli_data.cli import build_parser
from mapoli_data.summaries import by_district, digest, in_force

RUN_DATE = date(2026, 12, 27)


def summaries(rows):
    frame = pd.DataFrame(rows, columns=["office", "district", "effective_date", "summary"])
    frame["district_id"] = [
        f"state-rep/{d.lower().replace(' ', '-')}" if o == "State Representative" else None
        for o, d in zip(frame["office"], frame["district"], strict=True)
    ]
    return frame


TENTH = [
    ("State Representative", "Tenth Suffolk", "2023-01-04", "The first summary."),
    ("State Representative", "Tenth Suffolk", "2026-12-18", "The   newer\nsummary."),
]


def test_the_newest_summary_on_or_before_the_run_date_is_in_force():
    current = by_district(summaries(TENTH), RUN_DATE)
    assert current == {
        "state-rep/tenth-suffolk": {"text": "The newer summary.", "effective_date": "2026-12-18"}
    }


def test_an_earlier_run_date_picks_the_earlier_summary():
    current = by_district(summaries(TENTH), date(2026, 12, 1))
    assert current["state-rep/tenth-suffolk"]["effective_date"] == "2023-01-04"


def test_a_future_dated_summary_is_not_in_force_yet():
    rows = [
        *TENTH,
        ("State Representative", "Tenth Suffolk", "2027-01-15", "A future summary."),
        ("State Representative", "First Testing", "2027-02-01", "Only a future summary."),
    ]
    current = by_district(summaries(rows), RUN_DATE)
    assert current["state-rep/tenth-suffolk"]["effective_date"] == "2026-12-18"
    assert "state-rep/first-testing" not in current
    later = by_district(summaries(rows), date(2027, 1, 15))
    assert later["state-rep/tenth-suffolk"]["text"] == "A future summary."


def test_digest_changes_only_when_a_dated_summary_takes_effect():
    rows = summaries([*TENTH, ("State Representative", "Tenth Suffolk", "2027-01-15", "Later.")])
    assert digest(rows, RUN_DATE) == digest(rows, date(2027, 1, 14))
    assert digest(rows, RUN_DATE) != digest(rows, date(2027, 1, 15))


def test_digest_ignores_row_order_and_text():
    rows = summaries(TENTH)
    reordered = rows.iloc[::-1].reset_index(drop=True)
    edited = rows.assign(summary="Edited text.")
    assert digest(rows, RUN_DATE) == digest(reordered, RUN_DATE) == digest(edited, RUN_DATE)


def test_in_force_keeps_one_row_per_district():
    rows = summaries(
        [*TENTH, ("State Senate", "First Middlesex", "2023-01-04", "A Senate district.")]
    )
    current = in_force(rows, RUN_DATE)
    assert list(zip(current["office"], current["district"], strict=True)) == [
        ("State Representative", "Tenth Suffolk"),
        ("State Senate", "First Middlesex"),
    ]


def test_as_of_overrides_the_run_date():
    args = build_parser().parse_args(["build", "--as-of", "2026-12-27"])
    assert args.as_of == RUN_DATE
    assert build_parser().parse_args(["check", "--site-url", "https://x.test/"]).as_of is None
