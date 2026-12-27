"""The unchanged-input check: should a refresh rebuild and deploy?"""

import json
from dataclasses import dataclass
from datetime import date

import httpx
import pandas as pd

from .config import SCHEMA_VERSION
from .fetch import FetchedInput
from .summaries import digest as summary_digest


@dataclass
class CheckResult:
    changed: bool
    reasons: list[str]

    def describe(self) -> str:
        if not self.changed:
            return (
                "unchanged: every input, the summaries in force, and the pipeline"
                " match the deployed build"
            )
        return "changed:\n" + "\n".join(f"  - {reason}" for reason in self.reasons)


def manifest_url(site_url: str) -> str:
    return site_url.rstrip("/") + "/data/manifest.json"


def read_deployed_manifest(site_url: str, client: httpx.Client | None = None) -> dict | None:
    """The deployed manifest, or None when it is missing or unreadable."""
    own = client is None
    http = client or httpx.Client(timeout=60.0, follow_redirects=True)
    try:
        response = http.get(manifest_url(site_url))
        if not response.is_success:
            return None
        manifest = response.json()
        return manifest if isinstance(manifest, dict) else None
    except (httpx.HTTPError, json.JSONDecodeError, ValueError):
        return None
    finally:
        if own:
            http.close()


def compare(
    fetched: dict[str, FetchedInput],
    deployed: dict | None,
    *,
    as_of: date,
    pipeline_version: str,
) -> CheckResult:
    """Compare input hashes, the summaries in force, and the pipeline version."""
    if deployed is None:
        return CheckResult(True, ["the deployed site has no readable data/manifest.json"])
    reasons: list[str] = []
    try:
        deployed_inputs = {i["key"]: i["sha256"] for i in deployed["inputs"]}
        deployed_digest = deployed["summary_digest"]
        deployed_version = deployed["pipeline_version"]
        deployed_schema = deployed["schema_version"]
    except (KeyError, TypeError):
        return CheckResult(True, ["the deployed manifest is missing required fields"])

    for key, item in sorted(fetched.items()):
        if key not in deployed_inputs:
            reasons.append(f"new input: the {item.label}")
        elif deployed_inputs[key] != item.sha256:
            reasons.append(f"the {item.label} changed ({item.url})")
    for key in sorted(set(deployed_inputs) - set(fetched)):
        reasons.append(f"input {key} is no longer used")

    summaries = pd.read_csv(fetched["district_summaries"].path, dtype=str)
    if summary_digest(summaries, as_of) != deployed_digest:
        reasons.append(f"the district summaries in force on {as_of.isoformat()} changed")
    if pipeline_version != deployed_version:
        reasons.append(f"the pipeline changed ({deployed_version} -> {pipeline_version})")
    if deployed_schema != SCHEMA_VERSION:
        reasons.append(f"the data schema changed ({deployed_schema} -> {SCHEMA_VERSION})")
    return CheckResult(bool(reasons), reasons)
