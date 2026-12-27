"""Checks against the published ma-election-db (marked live)."""

import pytest

pytestmark = pytest.mark.live


def test_registry_has_every_current_district(live_inputs):
    assert live_inputs.registry.counts() == {
        "state-rep": 160,
        "state-senate": 40,
        "gov-council": 8,
        "us-house": 9,
    }


def test_current_cycle_inputs_all_resolve(live_inputs):
    assert live_inputs.district_demographics["district_id"].notna().all()
    assert live_inputs.summaries["district_id"].notna().all()
    for geo in live_inputs.district_geometry.values():
        assert geo["district_id"].notna().all()
    current = live_inputs.district_pvi[live_inputs.district_pvi["pvi_year"] > 2021]
    assert current["district_id"].notna().all()
    assert current.groupby("pvi_year")["district_id"].nunique().to_dict() == {2022: 200, 2024: 217}


def test_former_districts_are_left_without_an_identifier(live_inputs):
    pvi = live_inputs.district_pvi
    assert pvi.loc[pvi["district"] == "Fourth Berkshire", "district_id"].isna().all()
    elections = live_inputs.elections
    house_10 = elections[(elections["office"] == "U.S. House") & (elections["district"] == "10")]
    assert len(house_10) > 0
    assert house_10["district_id"].isna().all()
