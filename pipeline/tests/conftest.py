"""Shared fixtures. Tests marked `live` use the published ma-election-db.

Live tests reuse the inputs that `mapoli-data check` or `mapoli-data build`
downloaded into .cache/inputs, and download them once if they are missing.
Deselect them with `-m "not live"`.
"""

import json
from datetime import date
from pathlib import Path

import pytest

from mapoli_data.fetch import FetchError, fetch_inputs, load_cached_inputs
from mapoli_data.gaps import GapTracker, load_known_gaps

REPO = Path(__file__).resolve().parents[2]
CACHE = REPO / ".cache" / "inputs"


def pytest_configure(config):
    config.addinivalue_line(
        "markers", "live: uses the published ma-election-db (deselect with -m 'not live')"
    )


@pytest.fixture(scope="session")
def live_fetched():
    try:
        return load_cached_inputs(CACHE)
    except FetchError:
        return fetch_inputs(CACHE)


@pytest.fixture(scope="session")
def live_gaps():
    return GapTracker(load_known_gaps())


@pytest.fixture(scope="session")
def live_inputs(live_fetched, live_gaps):
    from mapoli_data.inputs import load_inputs

    return load_inputs(live_fetched, live_gaps)


@pytest.fixture(scope="session")
def live_pieces(live_inputs, live_gaps):
    from mapoli_data.geography import prepare_pieces

    errors: list[str] = []
    pieces = prepare_pieces(live_inputs, live_gaps, errors)
    assert errors == []
    return pieces


@pytest.fixture(scope="session")
def live_build(live_fetched, tmp_path_factory):
    """A full build into a temporary directory, with its own gap tracker."""
    from mapoli_data.build import build

    out = tmp_path_factory.mktemp("live-build") / "data"
    gaps = GapTracker(load_known_gaps())
    return build(live_fetched, out, as_of=date.today(), pipeline_version="test", gaps=gaps)


@pytest.fixture(scope="session")
def live_output(live_build):
    """Read one output file of the live build: live_output("districts.json")."""

    def read(name: str):
        return json.loads((live_build.out_dir / name).read_text())

    return read
