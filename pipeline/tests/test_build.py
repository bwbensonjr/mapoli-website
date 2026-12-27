"""Full builds from the synthetic inputs: validation, failure handling, determinism."""

import hashlib
import json
from datetime import UTC, datetime
from pathlib import Path

import pytest
import synthetic_inputs as S

from mapoli_data import build as build_module
from mapoli_data.build import BuildError, build
from mapoli_data.config import SCHEMA_VERSION
from mapoli_data.gaps import GapTracker

EXPECTED_FILES = [
    "boundaries.topojson",
    "districts.json",
    "elections/gov-council.json",
    "elections/state-rep.json",
    "elections/state-senate.json",
    "elections/us-house.json",
    "manifest.json",
    "municipalities.json",
    "overlaps.json",
    "precincts.json",
    "precincts.topojson",
]


def run(tmp_path: Path, inputs: S.SyntheticInputs | None = None, name="inputs", **kwargs):
    fetched = (inputs or S.synthetic_inputs()).write(tmp_path / name)
    kwargs.setdefault("as_of", S.AS_OF)
    kwargs.setdefault("pipeline_version", "test")
    kwargs.setdefault("gaps", GapTracker([]))
    kwargs.setdefault("settings", S.SETTINGS)
    return build(fetched, kwargs.pop("out", tmp_path / "site" / "data"), **kwargs)


def tree(root: Path) -> dict[str, str]:
    return {
        p.relative_to(root).as_posix(): hashlib.sha256(p.read_bytes()).hexdigest()
        for p in sorted(root.rglob("*"))
        if p.is_file()
    }


@pytest.fixture
def deployed(tmp_path):
    """An output directory holding an earlier good build."""
    result = run(tmp_path, name="good-inputs")
    return result.out_dir, tree(result.out_dir)


def assert_untouched(out_dir: Path, before: dict[str, str]) -> None:
    assert tree(out_dir) == before
    leftovers = [p.name for p in out_dir.parent.iterdir() if p.name != out_dir.name]
    assert leftovers == []


def test_synthetic_build_writes_every_file_and_the_manifest(tmp_path):
    result = run(tmp_path)
    assert sorted(tree(result.out_dir)) == EXPECTED_FILES
    manifest = json.loads((result.out_dir / "manifest.json").read_text())
    assert manifest == result.manifest
    assert manifest["schema_version"] == SCHEMA_VERSION
    assert manifest["pipeline_version"] == "test"
    assert manifest["as_of"] == "2026-12-27"
    assert manifest["pvi_year"] == 2024
    assert manifest["census_year"] == 2024
    assert manifest["presidential_years"] == [2012, 2016, 2020, 2024]
    assert manifest["latest_election_date"] == "2025-06-10"
    assert manifest["known_gaps"] == []
    assert len(manifest["inputs"]) == 14
    outputs = {o["path"]: o["sha256"] for o in manifest["outputs"]}
    assert outputs == {k: v for k, v in tree(result.out_dir).items() if k != "manifest.json"}


def test_a_district_without_an_incumbent_fails_and_publishes_nothing(tmp_path, deployed):
    out_dir, before = deployed
    inputs = S.synthetic_inputs()
    elections = inputs.frames["election_summaries"]
    inputs.frames["election_summaries"] = elections[
        ~elections["district"].isin(["Second Fixture", "Test"])
    ]
    with pytest.raises(BuildError) as exc:
        run(tmp_path, inputs, out=out_dir)
    assert "state-rep/second-fixture has no election, so no incumbent" in exc.value.problems
    assert "state-senate/test has no election, so no incumbent" in exc.value.problems
    assert_untouched(out_dir, before)


def test_a_pvi_mismatch_fails_and_publishes_nothing(tmp_path, deployed):
    out_dir, before = deployed
    inputs = S.synthetic_inputs()
    pvi = inputs.frames["district_pvi"]
    row = (pvi["district"] == "First Fixture") & (pvi["pvi_year"] == 2024)
    pvi.loc[row, "pvi_n"] = pvi.loc[row, "pvi_n"] + 0.2
    with pytest.raises(BuildError) as exc:
        run(tmp_path, inputs, out=out_dir)
    [problem] = exc.value.problems
    assert problem.startswith("PVI check: state-rep/first-fixture published ")
    assert_untouched(out_dir, before)


def test_a_schema_violation_fails_and_publishes_nothing(tmp_path, deployed, monkeypatch):
    out_dir, before = deployed
    assemble = build_module.assemble

    def broken(*args, **kwargs):
        assembled = assemble(*args, **kwargs)
        assembled.files["districts.json"]["districts"][1]["number"] = "two"
        assembled.files["municipalities.json"]["municipalities"][0]["mayor"] = "unexpected"
        return assembled

    monkeypatch.setattr(build_module, "assemble", broken)
    with pytest.raises(BuildError) as exc:
        run(tmp_path, out=out_dir)
    problems = exc.value.problems
    assert any(p.startswith("schema: districts.json: districts.1.number: ") for p in problems)
    assert any(
        p.startswith("schema: municipalities.json: municipalities.0.mayor: ") for p in problems
    )
    assert_untouched(out_dir, before)


def test_a_failed_first_build_leaves_no_output(tmp_path):
    inputs = S.synthetic_inputs()
    inputs.frames["district_summaries"] = inputs.frames["district_summaries"].iloc[1:]
    with pytest.raises(BuildError) as exc:
        run(tmp_path, inputs)
    assert exc.value.problems == ["state-rep/first-fixture has no summary in force on 2026-12-27"]
    assert list((tmp_path / "site").iterdir()) == []


def test_two_builds_are_identical_apart_from_the_build_time(tmp_path):
    first = run(
        tmp_path, out=tmp_path / "first" / "data", now=datetime(2026, 12, 27, 6, 0, tzinfo=UTC)
    )
    second = run(
        tmp_path, out=tmp_path / "second" / "data", now=datetime(2026, 12, 27, 18, 30, tzinfo=UTC)
    )
    first_tree, second_tree = tree(first.out_dir), tree(second.out_dir)
    assert first_tree.pop("manifest.json") != second_tree.pop("manifest.json")
    assert first_tree == second_tree
    assert first.manifest["built_at"] == "2026-12-27T06:00:00Z"
    assert second.manifest["built_at"] == "2026-12-27T18:30:00Z"
    assert {**first.manifest, "built_at": None} == {**second.manifest, "built_at": None}


def test_outputs_have_sorted_keys_and_rows(tmp_path):
    result = run(tmp_path)
    raw = (result.out_dir / "districts.json").read_text()
    data = json.loads(raw)
    assert raw == json.dumps(data, sort_keys=True, separators=(",", ":"), ensure_ascii=False)
    ids = [d["id"] for d in data["districts"]]
    assert ids == [
        "state-rep/first-fixture",
        "state-rep/second-fixture",
        "state-senate/fixture-and-test",
        "state-senate/test",
        "gov-council/first",
        "gov-council/second",
        "us-house/first",
        "us-house/second",
    ]
    precincts = json.loads((result.out_dir / "precincts.json").read_text())["precincts"]
    assert [p["id"] for p in precincts] == sorted(p["id"] for p in precincts)
