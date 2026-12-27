"""District summaries: the version in force on the run date."""

import hashlib
from datetime import date

import pandas as pd


def in_force(summaries: pd.DataFrame, as_of: date) -> pd.DataFrame:
    """For each district, the summary with the latest effective date on or before `as_of`."""
    dated = summaries[summaries["effective_date"] <= as_of.isoformat()]
    latest = dated.sort_values("effective_date").groupby(["office", "district"], sort=True).tail(1)
    return latest.sort_values(["office", "district"]).reset_index(drop=True)


def digest(summaries: pd.DataFrame, as_of: date) -> str:
    """A hash of which summary version is in force for each district.

    The check compares it with the deployed manifest, so a dated summary that
    takes effect triggers a rebuild even when no input file changed. It uses
    the published names, so the check needs no other input.
    """
    current = in_force(summaries, as_of)
    lines = sorted(
        f"{o}\t{d}\t{e}"
        for o, d, e in zip(
            current["office"], current["district"], current["effective_date"], strict=True
        )
    )
    return hashlib.sha256("\n".join(lines).encode()).hexdigest()


def by_district(summaries: pd.DataFrame, as_of: date) -> dict[str, dict]:
    """district id -> {"text", "effective_date"}; needs the `district_id` column."""
    current = in_force(summaries, as_of)
    return {
        str(r.district_id): {
            "text": " ".join(str(r.summary).split()),
            "effective_date": str(r.effective_date),
        }
        for r in current.itertuples()
        if isinstance(r.district_id, str)
    }
