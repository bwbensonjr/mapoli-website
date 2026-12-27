"""Reading the inputs and attaching district identifiers, on the synthetic input set."""

import pytest
import synthetic_inputs as S

from mapoli_data.gaps import Gap, GapTracker
from mapoli_data.identity import IdentityError
from mapoli_data.inputs import DISPLAY_MATCH, load_inputs

GARBLED = "2Second Fixturz"


def garbled_pvi() -> S.SyntheticInputs:
    """A 2024 PVI row whose name matches no district, but whose display name is right."""
    inputs = S.synthetic_inputs()
    pvi = inputs.frames["district_pvi"]
    row = (pvi["district"] == "Second Fixture") & (pvi["pvi_year"] == 2024)
    pvi.loc[row, "district"] = GARBLED
    return inputs


def load(tmp_path, inputs, gaps):
    fetched = inputs.write(tmp_path / "inputs")
    return load_inputs(fetched, gaps, expected_districts=S.SETTINGS.expected_districts)


def test_synthetic_inputs_resolve(tmp_path):
    inputs = load(tmp_path, S.synthetic_inputs(), GapTracker([]))
    assert inputs.registry.counts() == S.SETTINGS.expected_districts
    assert inputs.census_year == 2024
    assert len(inputs.district_demographics) == 8  # the 2019 rows are dropped
    assert inputs.summaries["district_id"].notna().all()
    pvi = inputs.district_pvi
    assert pvi.loc[pvi["pvi_year"] > 2021, "district_id"].notna().all()
    assert pvi.loc[pvi["district"] == "Third Fixture", "district_id"].isna().all()
    elections = inputs.elections
    assert elections.loc[elections["district"] == "10", "district_id"].isna().all()


def test_a_listed_display_name_match_is_resolved_and_reported(tmp_path):
    gap = Gap(
        id="garbled-names",
        kind=DISPLAY_MATCH,
        records=("district_pvi",),
        treatment="accept",
        reason="Some names are garbled; their display names are right.",
    )
    gaps = GapTracker([gap])
    inputs = load(tmp_path, garbled_pvi(), gaps)
    pvi = inputs.district_pvi
    assert pvi.loc[pvi["district"] == GARBLED, "district_id"].tolist() == [S.synthetic.SECOND_REP]
    assert gaps.applied == {
        "garbled-names": {"district_pvi": f"1 name in 2024: '{GARBLED}' as 2nd Fixture"}
    }


def test_an_unlisted_display_name_match_fails(tmp_path):
    gaps = GapTracker([])
    with pytest.raises(IdentityError) as exc:
        load(tmp_path, garbled_pvi(), gaps)
    assert f"district '{GARBLED}' matches only by display name" in str(exc.value)
    assert gaps.unlisted == [
        f"{DISPLAY_MATCH}: district_pvi: '{GARBLED}' (2024) matched as 2nd Fixture"
    ]


def test_an_unknown_current_district_fails(tmp_path):
    inputs = S.synthetic_inputs()
    summaries = inputs.frames["district_summaries"]
    summaries.loc[0, "district"] = "Fifth Fixture"
    with pytest.raises(IdentityError) as exc:
        load(tmp_path, inputs, GapTracker([]))
    assert "district_summaries.csv: State Representative district 'Fifth Fixture'" in str(exc.value)
