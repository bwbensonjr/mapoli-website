"""Known upstream gaps: a reviewed list of problems the build tolerates and reports."""

from dataclasses import dataclass, field
from pathlib import Path
from typing import Literal

import yaml
from pydantic import BaseModel, ConfigDict

DEFAULT_PATH = Path(__file__).resolve().parents[2] / "known_gaps.yaml"

GapKind = Literal[
    "precinct-missing-from-table",
    "area-mismatch",
    "district-name-resolved-by-display",
]
Treatment = Literal["exclude", "accept"]


class Gap(BaseModel):
    model_config = ConfigDict(extra="forbid", frozen=True)

    id: str
    kind: GapKind
    records: tuple[str, ...]
    treatment: Treatment
    reason: str
    upstream: str | None = None


class GapError(ValueError):
    """Problems in the inputs that the known-gaps list does not cover."""


def load_known_gaps(path: Path = DEFAULT_PATH) -> list["Gap"]:
    entries = yaml.safe_load(Path(path).read_text()) or []
    gaps = [Gap.model_validate(entry) for entry in entries]
    ids = [g.id for g in gaps]
    if len(set(ids)) != len(ids):
        raise GapError(f"{path}: duplicate gap ids")
    return gaps


@dataclass
class GapTracker:
    """Collects problems found during a build and matches them against the list."""

    gaps: list[Gap]
    applied: dict[str, dict[str, str]] = field(default_factory=dict)
    unlisted: list[str] = field(default_factory=list)

    def find(self, kind: str, record: str) -> Gap | None:
        for gap in self.gaps:
            if gap.kind == kind and record in gap.records:
                return gap
        return None

    def handle(self, kind: str, record: str, detail: str) -> Gap | None:
        """Report a problem found in the inputs.

        Returns the listed gap whose treatment the caller applies, or None when
        the problem is not listed. Unlisted problems fail the build in `finish`.
        """
        gap = self.find(kind, record)
        if gap is None:
            self.unlisted.append(f"{kind}: {record}: {detail}")
            return None
        details = self.applied.setdefault(gap.id, {})
        details[record] = "; ".join(filter(None, [details.get(record), detail]))
        return gap

    def stale_warnings(self) -> list[str]:
        warnings = []
        for gap in self.gaps:
            seen = self.applied.get(gap.id, {})
            if not seen:
                warnings.append(f"known gap {gap.id} no longer occurs; the entry can be removed")
                continue
            unused = [r for r in gap.records if r not in seen]
            if unused:
                warnings.append(f"known gap {gap.id} no longer applies to {', '.join(unused)}")
        return warnings

    def raise_if_unlisted(self) -> None:
        if self.unlisted:
            raise GapError(
                "problems not in known_gaps.yaml:\n" + "\n".join(sorted(set(self.unlisted)))
            )

    def report(self) -> list[dict]:
        """The gaps that applied, for the manifest and the build log."""
        out = []
        for gap in self.gaps:
            seen = self.applied.get(gap.id)
            if not seen:
                continue
            out.append(
                {
                    "id": gap.id,
                    "kind": gap.kind,
                    "treatment": gap.treatment,
                    "reason": " ".join(gap.reason.split()),
                    "upstream": gap.upstream,
                    "records": [{"record": r, "detail": seen[r]} for r in sorted(seen)],
                }
            )
        return out
