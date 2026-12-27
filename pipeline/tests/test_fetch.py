import httpx
import pytest

from mapoli_data.config import Input
from mapoli_data.fetch import FetchError, fetch_inputs, load_cached_inputs

BASE = "https://example.test/data/"
SUMMARIES = Input("election_summaries", "summaries.csv.gz", "election summaries")
PVI = Input("district_pvi", "pvi/pvi.csv.gz", "district PVI")


def client_for(routes, headers=None):
    def handler(request: httpx.Request) -> httpx.Response:
        body = routes.get(request.url.path)
        if body is None:
            return httpx.Response(404, text="not found")
        return httpx.Response(200, content=body, headers=headers or {})

    return httpx.Client(transport=httpx.MockTransport(handler))


def test_downloads_each_input_into_the_cache(tmp_path):
    routes = {"/data/summaries.csv.gz": b"a,b\n1,2\n", "/data/pvi/pvi.csv.gz": b"x\n"}
    fetched = fetch_inputs(
        tmp_path, base_url=BASE, inputs=[SUMMARIES, PVI], client=client_for(routes)
    )
    assert set(fetched) == {"election_summaries", "district_pvi"}
    assert fetched["district_pvi"].path.read_bytes() == b"x\n"
    assert fetched["election_summaries"].size == 8
    assert fetched["election_summaries"].url == "https://example.test/data/summaries.csv.gz"


def test_a_missing_input_fails_with_its_name(tmp_path):
    routes = {"/data/summaries.csv.gz": b"a,b\n1,2\n"}
    with pytest.raises(FetchError, match=r"district PVI .*HTTP 404"):
        fetch_inputs(tmp_path, base_url=BASE, inputs=[SUMMARIES, PVI], client=client_for(routes))


def test_hash_ignores_etag_and_last_modified(tmp_path):
    body = b"office,district\nState Senate,First Middlesex\n"
    routes = {"/data/summaries.csv.gz": body}
    first = fetch_inputs(
        tmp_path / "one",
        base_url=BASE,
        inputs=[SUMMARIES],
        client=client_for(
            routes, {"ETag": "\"6b25f321-2a\"", "Last-Modified": "Mon, 01 Dec 2026 10:00:00 GMT"}
        ),
    )
    second = fetch_inputs(
        tmp_path / "two",
        base_url=BASE,
        inputs=[SUMMARIES],
        client=client_for(
            routes, {"ETag": "\"6c01aa90-2a\"", "Last-Modified": "Sat, 26 Dec 2026 09:30:00 GMT"}
        ),
    )
    assert first["election_summaries"].sha256 == second["election_summaries"].sha256
    assert first["election_summaries"].size == second["election_summaries"].size == len(body)


def test_reuses_a_download_from_the_same_run(tmp_path):
    routes = {"/data/summaries.csv.gz": b"a\n"}
    fetched = fetch_inputs(tmp_path, base_url=BASE, inputs=[SUMMARIES], client=client_for(routes))
    reused = load_cached_inputs(tmp_path, base_url=BASE, inputs=[SUMMARIES])
    assert reused["election_summaries"].sha256 == fetched["election_summaries"].sha256


def test_reuse_rejects_a_changed_cache_file(tmp_path):
    routes = {"/data/summaries.csv.gz": b"a\n"}
    fetch_inputs(tmp_path, base_url=BASE, inputs=[SUMMARIES], client=client_for(routes))
    (tmp_path / "summaries.csv.gz").write_bytes(b"changed\n")
    with pytest.raises(FetchError, match="no longer matches"):
        load_cached_inputs(tmp_path, base_url=BASE, inputs=[SUMMARIES])
