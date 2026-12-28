// Formatting for numbers, shares, dates, PVI, and parties.
import type { Pvi } from "./data/types";

const integer = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });
const dateFormat = new Intl.DateTimeFormat("en-US", {
  year: "numeric",
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

/** Shown for a value the data does not have. */
export const MISSING = "n/a";

export function formatCount(value: number | null | undefined): string {
  return value === null || value === undefined ? MISSING : integer.format(value);
}

export function formatMoney(value: number | null | undefined): string {
  return value === null || value === undefined ? MISSING : `$${integer.format(value)}`;
}

/** A share from 0 to 1 as a percentage, e.g. 0.4567 -> "45.7%". */
export function formatShare(value: number | null | undefined, digits = 1): string {
  if (value === null || value === undefined) return MISSING;
  return `${(value * 100).toFixed(digits)}%`;
}

/**
 * A candidate's vote share as a whole percentage, e.g. 0.543 -> "54%". Shares
 * that round to 0 or 100 without being exactly that read "<1%" and ">99%", so
 * a nearly unopposed race does not look uncontested.
 */
export function formatVoteShare(value: number | null | undefined): string {
  if (value === null || value === undefined) return MISSING;
  if (value > 0 && value < 0.005) return "<1%";
  if (value >= 0.995 && value < 1) return ">99%";
  return `${Math.round(value * 100)}%`;
}

/** A population share as a whole percentage, with "<1%" for small nonzero shares. */
export function formatPopShare(value: number | null | undefined): string {
  if (value === null || value === undefined) return MISSING;
  if (value > 0 && value < 0.005) return "<1%";
  return `${Math.round(value * 100)}%`;
}

export function capitalize(text: string | null | undefined): string {
  return text ? text.charAt(0).toUpperCase() + text.slice(1) : MISSING;
}

export function formatArea(squareMiles: number | null | undefined): string {
  if (squareMiles === null || squareMiles === undefined) return MISSING;
  const digits = squareMiles < 1 ? 2 : 1;
  return `${squareMiles.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  })} sq mi`;
}

export function formatAge(value: number | null | undefined): string {
  return value === null || value === undefined ? MISSING : value.toFixed(1);
}

/** An ISO date such as "2022-11-08" as "Nov 8, 2022". */
export function formatDate(iso: string | null | undefined): string {
  if (!iso) return MISSING;
  const date = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  return Number.isNaN(date.getTime()) ? iso : dateFormat.format(date);
}

export function formatPvi(pvi: Pvi | null | undefined): string {
  return pvi ? pvi.label : "unavailable";
}

export function partyLetter(party: string): string {
  if (party === "Democratic") return "D";
  if (party === "Republican") return "R";
  if (party === "Unenrolled" || party === "Other") return "U";
  return party.slice(0, 1).toUpperCase();
}

/** ma-election-db's party abbreviations; other parties keep their full name. */
const PARTY_ABBREVIATIONS: Record<string, string> = {
  democratic: "D",
  republican: "R",
  unenrolled: "U",
  libertarian: "L",
  "green-rainbow": "GR",
  "natural law": "NL",
};

export function partyAbbreviation(party: string): string {
  return PARTY_ABBREVIATIONS[party.trim().toLowerCase()] ?? party;
}

/** A candidate's party and home town, as "(D-Waltham)", or "(D)" with no town. */
export function partyAndTown(party: string, cityTown: string | null | undefined): string {
  const abbreviation = partyAbbreviation(party);
  return cityTown ? `(${abbreviation}-${cityTown})` : `(${abbreviation})`;
}

/** A candidate as "Thomas M. Stanley (D-Waltham)". */
export function candidateLabel(candidate: {
  name: string;
  party: string;
  city_town: string | null | undefined;
}): string {
  return `${candidate.name} ${partyAndTown(candidate.party, candidate.city_town)}`;
}
