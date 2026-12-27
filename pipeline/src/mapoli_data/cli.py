"""Command-line entry point: `mapoli-data build`, `check`, and `schema`."""

import argparse
import os
import subprocess
import sys
from datetime import UTC, date, datetime
from pathlib import Path

from .config import BASE_URL

DEFAULT_CACHE = Path(".cache/inputs")
DEFAULT_SCHEMA = Path("contract/atlas-data.schema.json")


def _date(text: str) -> date:
    return date.fromisoformat(text)


def default_as_of() -> date:
    return datetime.now(UTC).date()


def default_pipeline_version() -> str:
    """The repository commit: GITHUB_SHA in CI, otherwise git (with -dirty for local edits)."""
    if os.environ.get("GITHUB_SHA"):
        return os.environ["GITHUB_SHA"]
    try:
        commit = subprocess.run(
            ["git", "rev-parse", "HEAD"], capture_output=True, text=True, check=True
        ).stdout.strip()
        dirty = subprocess.run(
            ["git", "status", "--porcelain", "--untracked-files=no"],
            capture_output=True,
            text=True,
            check=True,
        ).stdout.strip()
    except (OSError, subprocess.CalledProcessError):
        return "unknown"
    return f"{commit}-dirty" if dirty else commit


def build_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="mapoli-data",
        description="Build the atlas data files from the published ma-election-db.",
    )
    sub = parser.add_subparsers(dest="command", required=True, metavar="{build,check,schema}")

    common = argparse.ArgumentParser(add_help=False)
    common.add_argument(
        "--as-of",
        type=_date,
        default=None,
        help="run date that picks the summaries in force (default: today, UTC)",
    )
    common.add_argument(
        "--cache-dir", type=Path, default=DEFAULT_CACHE, help="run cache for downloaded inputs"
    )
    common.add_argument("--base-url", default=BASE_URL, help="published ma-election-db data URL")
    common.add_argument(
        "--pipeline-version", default=None, help="recorded pipeline version (default: git commit)"
    )

    build = sub.add_parser(
        "build",
        parents=[common],
        help="download the inputs, build every data file, and validate it",
    )
    build.add_argument("--out", type=Path, default=Path("public/data"), help="output directory")
    build.add_argument(
        "--reuse-inputs",
        action="store_true",
        help="use the inputs `check` downloaded earlier in this run instead of downloading",
    )
    build.add_argument("--known-gaps", type=Path, default=None, help="known gaps YAML file")

    check = sub.add_parser(
        "check",
        parents=[common],
        help="report whether the inputs changed since the deployed build",
    )
    check.add_argument("--site-url", required=True, help="base URL of the deployed atlas")
    check.add_argument(
        "--github-output",
        action="store_true",
        help="also write changed=true|false to $GITHUB_OUTPUT",
    )

    schema = sub.add_parser("schema", help="export the data contract as JSON Schema")
    schema.add_argument("--out", type=Path, default=DEFAULT_SCHEMA)
    return parser


def run_build(args: argparse.Namespace) -> int:
    from .build import BuildError, build
    from .fetch import FetchError, fetch_inputs, load_cached_inputs
    from .gaps import DEFAULT_PATH, GapError, GapTracker, load_known_gaps
    from .identity import IdentityError

    as_of = args.as_of or default_as_of()
    version = args.pipeline_version or default_pipeline_version()
    try:
        if args.reuse_inputs:
            fetched = load_cached_inputs(args.cache_dir, base_url=args.base_url)
            print(f"reusing the inputs in {args.cache_dir}")
        else:
            fetched = fetch_inputs(args.cache_dir, base_url=args.base_url)
            print(f"downloaded {len(fetched)} inputs from {args.base_url}")
        gaps = GapTracker(load_known_gaps(args.known_gaps or DEFAULT_PATH))
        result = build(fetched, args.out, as_of=as_of, pipeline_version=version, gaps=gaps)
    except (FetchError, IdentityError, GapError, BuildError) as exc:
        print(f"build failed: {exc}", file=sys.stderr)
        return 1

    print(f"built {args.out} (as of {as_of.isoformat()}, pipeline {version})")
    for gap in result.manifest["known_gaps"]:
        records = ", ".join(r["record"] for r in gap["records"])
        print(f"known gap {gap['id']} ({gap['treatment']}): {records}")
        for record in gap["records"]:
            print(f"    {record['record']}: {record['detail']}")
    for warning in result.warnings:
        print(f"warning: {warning}")
    print("outputs (bytes raw / gzipped):")
    for name, (raw, gz) in sorted(result.sizes.items()):
        print(f"  {name:32} {raw:>10,} {gz:>10,}")
    print(f"startup data, gzipped: {result.startup_gzip_bytes():,} bytes")
    return 0


def run_check(args: argparse.Namespace) -> int:
    from .check import compare, manifest_url, read_deployed_manifest
    from .fetch import FetchError, fetch_inputs

    as_of = args.as_of or default_as_of()
    version = args.pipeline_version or default_pipeline_version()
    try:
        fetched = fetch_inputs(args.cache_dir, base_url=args.base_url)
    except FetchError as exc:
        print(f"check failed: {exc}", file=sys.stderr)
        return 1
    deployed = read_deployed_manifest(args.site_url)
    if deployed is None:
        print(f"no deployed manifest at {manifest_url(args.site_url)}")
    result = compare(fetched, deployed, as_of=as_of, pipeline_version=version)
    print(result.describe())
    if args.github_output:
        target = os.environ.get("GITHUB_OUTPUT")
        if not target:
            print("check failed: --github-output needs $GITHUB_OUTPUT", file=sys.stderr)
            return 1
        with open(target, "a") as fh:
            fh.write(f"changed={'true' if result.changed else 'false'}\n")
    return 0


def run_schema(args: argparse.Namespace) -> int:
    from .contract import write_schema

    write_schema(args.out)
    print(f"wrote {args.out}")
    return 0


def main(argv: list[str] | None = None) -> int:
    args = build_parser().parse_args(argv)
    handlers = {"build": run_build, "check": run_check, "schema": run_schema}
    return handlers[args.command](args)


if __name__ == "__main__":
    sys.exit(main())
