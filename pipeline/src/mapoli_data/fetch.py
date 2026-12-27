"""Downloads the inputs into a run cache and hashes them by content.

The published ma-election-db gives every file a new ETag and Last-Modified time
on each deploy, so neither header says whether a file changed. Inputs are
compared by the SHA-256 of their bytes instead.
"""

import hashlib
import json
from collections.abc import Iterable
from dataclasses import dataclass
from pathlib import Path

import httpx

from .config import BASE_URL, INPUTS, Input

INDEX_FILE = "index.json"


class FetchError(RuntimeError):
    """An input could not be downloaded or read back from the run cache."""


@dataclass(frozen=True)
class FetchedInput:
    key: str
    label: str
    url: str
    sha256: str
    size: int
    path: Path

    def read_bytes(self) -> bytes:
        return self.path.read_bytes()


def content_hash(data: bytes) -> tuple[str, int]:
    """The SHA-256 hex digest and byte size of an input's contents."""
    return hashlib.sha256(data).hexdigest(), len(data)


def make_client(timeout: float = 120.0) -> httpx.Client:
    return httpx.Client(
        timeout=timeout,
        follow_redirects=True,
        headers={"User-Agent": "mapoli-data"},
        transport=httpx.HTTPTransport(retries=3),
    )


def fetch_inputs(
    cache_dir: Path,
    *,
    base_url: str = BASE_URL,
    inputs: Iterable[Input] = INPUTS,
    client: httpx.Client | None = None,
) -> dict[str, FetchedInput]:
    """Download every input into `cache_dir` and record their hashes there.

    Any failed request or non-success status raises FetchError naming the input.
    """
    cache_dir = Path(cache_dir)
    cache_dir.mkdir(parents=True, exist_ok=True)
    own_client = client is None
    http = client or make_client()
    fetched: dict[str, FetchedInput] = {}
    try:
        for item in inputs:
            url = item.url(base_url)
            try:
                response = http.get(url)
            except httpx.HTTPError as exc:
                raise FetchError(f"could not download the {item.label} ({url}): {exc}") from exc
            if not response.is_success:
                raise FetchError(
                    f"could not download the {item.label} ({url}): HTTP {response.status_code}"
                )
            data = response.content
            sha256, size = content_hash(data)
            path = cache_dir / item.path
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
            fetched[item.key] = FetchedInput(item.key, item.label, url, sha256, size, path)
    finally:
        if own_client:
            http.close()
    _write_index(cache_dir, base_url, fetched)
    return fetched


def load_cached_inputs(
    cache_dir: Path, *, base_url: str = BASE_URL, inputs: Iterable[Input] = INPUTS
) -> dict[str, FetchedInput]:
    """Reuse a download made earlier in the same run, after re-checking each hash."""
    cache_dir = Path(cache_dir)
    index_path = cache_dir / INDEX_FILE
    if not index_path.exists():
        raise FetchError(f"no downloaded inputs in {cache_dir}; run without --reuse-inputs")
    index = json.loads(index_path.read_text())
    if index.get("base_url") != base_url:
        raise FetchError(f"the inputs in {cache_dir} came from {index.get('base_url')}")
    fetched: dict[str, FetchedInput] = {}
    for item in inputs:
        entry = index["inputs"].get(item.key)
        path = cache_dir / item.path
        if entry is None or not path.exists():
            raise FetchError(f"the {item.label} is missing from {cache_dir}")
        sha256, size = content_hash(path.read_bytes())
        if sha256 != entry["sha256"]:
            raise FetchError(f"the cached {item.label} no longer matches its recorded hash")
        fetched[item.key] = FetchedInput(item.key, item.label, entry["url"], sha256, size, path)
    return fetched


def _write_index(cache_dir: Path, base_url: str, fetched: dict[str, FetchedInput]) -> None:
    index = {
        "base_url": base_url,
        "inputs": {
            key: {"url": f.url, "sha256": f.sha256, "size": f.size}
            for key, f in sorted(fetched.items())
        },
    }
    (cache_dir / INDEX_FILE).write_text(json.dumps(index, indent=2, sort_keys=True) + "\n")
