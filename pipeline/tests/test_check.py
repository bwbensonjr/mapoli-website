"""`mapoli-data check`: should a refresh rebuild and deploy?"""

import json
from datetime import date

import httpx
import pytest
import synthetic_inputs as S

from mapoli_data import check as check_module
from mapoli_data import fetch as fetch_module
from mapoli_data.build import build
from mapoli_data.check import compare, read_deployed_manifest
from mapoli_data.cli import main
from mapoli_data.fetch import load_cached_inputs
from mapoli_data.gaps import GapTracker

SITE = "https://example.test/mapoli-website/"
FUTURE = ("State Representative", "First Fixture", "2027-01-15", "A summary dated ahead.")


def with_future_summary() -> S.SyntheticInputs:
    inputs = S.synthetic_inputs()
    summaries = inputs.frames["district_summaries"]
    summaries.loc[len(summaries)] = FUTURE
    return inputs


@pytest.fixture
def published(tmp_path):
    """The inputs of a deployed build, and that build's manifest."""
    inputs = with_future_summary()
    fetched = inputs.write(tmp_path / "published")
    result = build(
        fetched,
        tmp_path / "site" / "data",
        as_of=S.AS_OF,
        pipeline_version="abc123",
        gaps=GapTracker([]),
        settings=S.SETTINGS,
    )
    return inputs, fetched, result.manifest


def test_unchanged_inputs(published):
    _, fetched, manifest = published
    result = compare(fetched, manifest, as_of=S.AS_OF, pipeline_version="abc123")
    assert not result.changed
    assert result.reasons == []
    assert result.describe().startswith("unchanged:")


def test_one_changed_input(tmp_path, published):
    inputs, _, manifest = published
    demographics = inputs.frames["district_demographics"]
    demographics.loc[0, "median_age"] = 41.0
    fetched = inputs.write(tmp_path / "changed")
    result = compare(fetched, manifest, as_of=S.AS_OF, pipeline_version="abc123")
    assert result.changed
    url = f"{S.BASE_URL}demographics/ma_district_demographics.csv.gz"
    assert result.reasons == [f"the district demographics changed ({url})"]
    assert "changed:\n  - the district demographics changed" in result.describe()


def test_first_deployment(published):
    _, fetched, _ = published
    result = compare(fetched, None, as_of=S.AS_OF, pipeline_version="abc123")
    assert result.changed
    assert result.reasons == ["the deployed site has no readable data/manifest.json"]


def test_a_dated_summary_taking_effect(published):
    _, fetched, manifest = published
    day_before = compare(fetched, manifest, as_of=date(2027, 1, 14), pipeline_version="abc123")
    assert not day_before.changed
    on_the_day = compare(fetched, manifest, as_of=date(2027, 1, 15), pipeline_version="abc123")
    assert on_the_day.reasons == ["the district summaries in force on 2027-01-15 changed"]


def test_a_new_pipeline_version_or_schema(published):
    _, fetched, manifest = published
    result = compare(fetched, manifest, as_of=S.AS_OF, pipeline_version="def456")
    assert result.reasons == ["the pipeline changed (abc123 -> def456)"]
    older = {**manifest, "schema_version": 0}
    result = compare(fetched, older, as_of=S.AS_OF, pipeline_version="abc123")
    assert result.reasons == ["the data schema changed (0 -> 1)"]


def test_an_unreadable_manifest_counts_as_changed(published):
    _, fetched, manifest = published
    broken = {k: v for k, v in manifest.items() if k != "inputs"}
    result = compare(fetched, broken, as_of=S.AS_OF, pipeline_version="abc123")
    assert result.reasons == ["the deployed manifest is missing required fields"]


def manifest_client(status: int, body: bytes) -> httpx.Client:
    def handler(request: httpx.Request) -> httpx.Response:
        assert str(request.url) == SITE + "data/manifest.json"
        return httpx.Response(status, content=body)

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_read_deployed_manifest():
    good = json.dumps({"schema_version": 1}).encode()
    assert read_deployed_manifest(SITE, manifest_client(200, good)) == {"schema_version": 1}
    assert read_deployed_manifest(SITE, manifest_client(404, b"not found")) is None
    assert read_deployed_manifest(SITE, manifest_client(200, b"<html>")) is None
    assert read_deployed_manifest(SITE, manifest_client(200, b"[1, 2]")) is None


@pytest.mark.parametrize(
    ("version", "expected"), [("abc123", "changed=false\n"), ("def456", "changed=true\n")]
)
def test_check_command_reports_to_ci(tmp_path, published, monkeypatch, capsys, version, expected):
    _, fetched, manifest = published
    served = tmp_path / "published"
    monkeypatch.setattr(
        fetch_module, "make_client", lambda: httpx.Client(transport=S.serve(served))
    )
    monkeypatch.setattr(check_module, "read_deployed_manifest", lambda site_url: manifest)
    github_output = tmp_path / "github_output"
    monkeypatch.setenv("GITHUB_OUTPUT", str(github_output))
    cache = tmp_path / "cache"
    status = main(
        [
            "check",
            "--site-url",
            SITE,
            "--github-output",
            "--base-url",
            S.BASE_URL,
            "--cache-dir",
            str(cache),
            "--as-of",
            "2026-12-27",
            "--pipeline-version",
            version,
        ]
    )
    assert status == 0
    assert github_output.read_text() == expected
    # The build reuses this download instead of fetching again.
    reused = load_cached_inputs(cache, base_url=S.BASE_URL)
    assert {k: v.sha256 for k, v in reused.items()} == {k: v.sha256 for k, v in fetched.items()}
    out = capsys.readouterr().out
    assert out.startswith("unchanged:" if expected == "changed=false\n" else "changed:")
