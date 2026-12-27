"""Canonical identities for districts, cities and towns, and precincts.

Every source spells districts its own way ("Norfolk & Middlesex" or "Norfolk
and Middlesex", "8" or "Eighth"). One normalizer maps every spelling to the
current district set, which the 2021 precinct-to-district table defines.
"""

import re
from collections.abc import Iterable
from dataclasses import dataclass

from .config import EXPECTED_DISTRICTS, OFFICES, OFFICES_BY_SLUG, Office


class IdentityError(ValueError):
    """A name that matches no canonical identity."""


_UNIT_ORDINALS = {
    "first": 1,
    "second": 2,
    "third": 3,
    "fourth": 4,
    "fifth": 5,
    "sixth": 6,
    "seventh": 7,
    "eighth": 8,
    "ninth": 9,
}
_TEEN_ORDINALS = {
    "tenth": 10,
    "eleventh": 11,
    "twelfth": 12,
    "thirteenth": 13,
    "fourteenth": 14,
    "fifteenth": 15,
    "sixteenth": 16,
    "seventeenth": 17,
    "eighteenth": 18,
    "nineteenth": 19,
}
_TENS_ORDINALS = {"twentieth": 20, "thirtieth": 30, "fortieth": 40}
_TENS_CARDINALS = {"twenty": 20, "thirty": 30, "forty": 40}

_WORD_TO_NUMBER = {**_UNIT_ORDINALS, **_TEEN_ORDINALS, **_TENS_ORDINALS}
for _tens_word, _tens in _TENS_CARDINALS.items():
    for _unit_word, _unit in _UNIT_ORDINALS.items():
        _WORD_TO_NUMBER[f"{_tens_word}-{_unit_word}"] = _tens + _unit

_NUMBER_TO_WORD = {n: w for w, n in _WORD_TO_NUMBER.items()}

# mapoli.us `district_slug()` replaces each digit with an ordinal word.
_DIGIT_WORDS = (
    ("1", "first"),
    ("2", "second"),
    ("3", "third"),
    ("4", "fourth"),
    ("5", "fifth"),
    ("6", "sixth"),
    ("7", "seventh"),
    ("8", "eighth"),
    ("9", "ninth"),
)


def ordinal_word(number: int) -> str:
    """8 -> "Eighth", 37 -> "Thirty-Seventh"."""
    word = _NUMBER_TO_WORD.get(number)
    if word is None:
        raise IdentityError(f"no ordinal word for {number}")
    return "-".join(part.capitalize() for part in word.split("-"))


def ordinal_suffix(number: int) -> str:
    """8 -> "8th", 21 -> "21st", 12 -> "12th"."""
    if 10 <= number % 100 <= 20:
        suffix = "th"
    else:
        suffix = {1: "st", 2: "nd", 3: "rd"}.get(number % 10, "th")
    return f"{number}{suffix}"


def numeric_ordinals(name: str) -> str:
    """Replace ordinal words with numerals: "Thirty-Seventh Middlesex" -> "37th Middlesex"."""

    def replace(match: re.Match[str]) -> str:
        number = _WORD_TO_NUMBER.get(match.group(0).lower())
        return ordinal_suffix(number) if number is not None else match.group(0)

    return re.sub(r"\b[A-Za-z]+(?:-[A-Za-z]+)?\b", replace, name)


def clean_name(raw: object) -> str:
    """Trim, collapse whitespace, and spell "&" as "and"."""
    name = " ".join(str(raw).split())
    return re.sub(r"\s*&\s*", " and ", name)


def normalize_district_name(office: Office, raw: object) -> str:
    """Map any source's spelling of a district to its canonical formal name."""
    name = clean_name(raw)
    if office.number_names and name.isdigit():
        name = ordinal_word(int(name))
    return name


def slugify(name: str) -> str:
    """The mapoli.us `district_slug()` rules, also used for town slugs.

    Lowercase, spaces to hyphens, "&" to "and", commas removed, and each digit
    replaced with its ordinal word, applied in that order.
    """
    slug = name.lower().replace(" ", "-").replace("&", "and").replace(",", "")
    for digit, word in _DIGIT_WORDS:
        slug = slug.replace(digit, word)
    return slug


@dataclass(frozen=True, order=True)
class District:
    office_slug: str
    name: str

    @property
    def office(self) -> Office:
        return OFFICES_BY_SLUG[self.office_slug]

    @property
    def slug(self) -> str:
        return slugify(self.name)

    @property
    def id(self) -> str:
        return f"{self.office_slug}/{self.slug}"

    @property
    def full_name(self) -> str:
        """ "Tenth Suffolk"; districts named only by number get "District": "Eighth District"."""
        return f"{self.name} District" if self.office.number_names else self.name

    @property
    def short_name(self) -> str:
        """ "10th Suffolk"; "8th District" for districts named only by number."""
        return numeric_ordinals(self.full_name)


def municipality_slug(name: str) -> str:
    return slugify(clean_name(name))


def municipality_id(name: str) -> str:
    return f"city-town/{municipality_slug(name)}"


def precinct_slug(city_town: str, ward: object, precinct: object) -> str:
    """ "boston-6-9" for Boston Ward 6 Precinct 9; "abington-1" when the ward is "-"."""
    ward_text = str(ward).strip()
    parts = [municipality_slug(city_town)]
    if ward_text not in ("", "-"):
        parts.append(ward_text.lower())
    parts.append(str(precinct).strip().lower())
    return "-".join(parts)


def precinct_id(city_town: str, ward: object, precinct: object) -> str:
    return f"precinct/{precinct_slug(city_town, ward, precinct)}"


class DistrictRegistry:
    """The current districts of every office, keyed by canonical name."""

    def __init__(self, districts: Iterable[District]):
        self._by_key: dict[tuple[str, str], District] = {}
        for district in districts:
            self._by_key[(district.office_slug, district.name)] = district
        self._by_id = {d.id: d for d in self._by_key.values()}
        if len(self._by_id) != len(self._by_key):
            raise IdentityError("two districts share a slug")

    @classmethod
    def from_precinct_table(cls, table, source: str = "precinct-to-district table"):
        """Build the registry from the current cycle's precinct-to-district rows."""
        districts = []
        for office in OFFICES:
            for raw in sorted(set(table[office.column].dropna())):
                name = normalize_district_name(office, raw)
                if not name:
                    raise IdentityError(f"{source}: empty {office.name} district name")
                districts.append(District(office.slug, name))
        return cls(districts)

    def lookup(self, office: Office, raw: object) -> District | None:
        return self._by_key.get((office.slug, normalize_district_name(office, raw)))

    def resolve(self, office: Office, raw: object, source: str) -> District:
        district = self.lookup(office, raw)
        if district is None:
            raise IdentityError(
                f"{source}: {office.name} district {str(raw)!r} matches no current district"
            )
        return district

    def get(self, district_id: str) -> District:
        return self._by_id[district_id]

    def by_office(self, office_slug: str) -> list[District]:
        return sorted(d for d in self._by_key.values() if d.office_slug == office_slug)

    def counts(self) -> dict[str, int]:
        return {o.slug: len(self.by_office(o.slug)) for o in OFFICES}

    def check_counts(self, expected: dict[str, int] = EXPECTED_DISTRICTS) -> list[str]:
        counts = self.counts()
        return [
            f"{slug}: expected {n} districts, found {counts.get(slug, 0)}"
            for slug, n in expected.items()
            if counts.get(slug, 0) != n
        ]

    def __iter__(self):
        return iter(sorted(self._by_key.values()))

    def __len__(self) -> int:
        return len(self._by_key)
