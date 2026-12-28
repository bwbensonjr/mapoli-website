// Name search over cities and towns, districts, and incumbents.
//
// Text is compared in a simplified form: lowercase, with punctuation removed
// and "&" read as "and". Each name is also indexed with its ordinals turned
// into numerals ("Twenty-First" and "21st" both become "21"), so "1st suffolk"
// finds "First Suffolk" while "fir" still finds it by its spelled-out name.
//
// Ranking: an exact match first, then a match at the start of the name, then a
// match at the start of a later word, then names that contain every query
// word as the start of some word, in any order.
//
// Besides towns, districts, and incumbents, the index holds each district's
// former members, after the incumbents so a sitting member's seat comes first.
// When the query is a town's whole name, the districts that contain the town
// follow it in the results, past the result limit.
import type { Atlas } from "./data/atlas";
import { candidateLabel } from "./format";
import { FEATURE_KINDS, MEMBER_TITLES, OFFICE_NAMES, OFFICE_IDS, type OfficeId } from "./layers";

const UNITS: Record<string, number> = {
  first: 1,
  second: 2,
  third: 3,
  fourth: 4,
  fifth: 5,
  sixth: 6,
  seventh: 7,
  eighth: 8,
  ninth: 9,
};
const ORDINALS: Record<string, number> = {
  ...UNITS,
  tenth: 10,
  eleventh: 11,
  twelfth: 12,
  thirteenth: 13,
  fourteenth: 14,
  fifteenth: 15,
  sixteenth: 16,
  seventeenth: 17,
  eighteenth: 18,
  nineteenth: 19,
  twentieth: 20,
  thirtieth: 30,
  fortieth: 40,
};
const TENS: Record<string, number> = { twenty: 20, thirty: 30, forty: 40 };
const NUMERIC_ORDINAL = /^(\d+)(?:st|nd|rd|th)$/;

/** Lowercase, "&" as "and", no apostrophes, other punctuation as spaces. */
export function simplify(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/&/g, " and ")
    .replace(/['\u2019]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** `simplify`, with ordinal words and numbers turned into numerals. */
export function numeralForm(text: string): string {
  const words = simplify(text).split(" ").filter(Boolean);
  const out: string[] = [];
  for (let i = 0; i < words.length; i++) {
    const word = words[i];
    const next = words[i + 1];
    if (word in TENS && next !== undefined && next in UNITS) {
      out.push(String(TENS[word] + UNITS[next]));
      i++;
    } else if (word in ORDINALS) {
      out.push(String(ORDINALS[word]));
    } else {
      out.push(NUMERIC_ORDINAL.exec(word)?.[1] ?? word);
    }
  }
  return out.join(" ");
}

export type ResultKind = "municipality" | "district" | "incumbent" | "former" | "contains";

export interface SearchEntry {
  /** The feature that choosing this result selects. */
  id: string;
  kind: ResultKind;
  label: string;
  detail: string;
  /** Simplified names to match against. */
  forms: string[];
  /** Words that also count for matching every query word in any order. */
  words: string[];
  /** Tie-break order within a rank. */
  order: number;
}

export interface SearchResult {
  entry: SearchEntry;
  rank: number;
}

export interface SearchIndex {
  entries: SearchEntry[];
  /** For each town, the districts that contain all or part of it, by office. */
  containing: Map<string, SearchEntry[]>;
}

export function buildIndex(atlas: Atlas): SearchIndex {
  const entries: SearchEntry[] = [];
  const add = (entry: Omit<SearchEntry, "order" | "words">, extra: string[] = []) => {
    const words = new Set<string>();
    for (const text of [...entry.forms, ...extra]) for (const w of text.split(" ")) if (w) words.add(w);
    entries.push({ ...entry, words: [...words], order: entries.length });
  };

  for (const town of atlas.municipalities) {
    add({
      id: town.id,
      kind: "municipality",
      label: town.name,
      detail: town.county ? `City or town, ${town.county} County` : "City or town",
      forms: forms(town.name),
    });
  }
  const byOffice = (office: OfficeId) => atlas.districtsOf(office);
  for (const office of OFFICE_IDS) {
    for (const d of byOffice(office)) {
      add(
        {
          id: d.id,
          kind: "district",
          label: d.short_name,
          detail: `${FEATURE_KINDS[office]}, ${candidateLabel(d.incumbent)}`,
          forms: forms(d.name, d.short_name),
        },
        [simplify(OFFICE_NAMES[office])],
      );
    }
  }
  for (const office of OFFICE_IDS) {
    for (const d of byOffice(office)) {
      add(
        {
          id: d.id,
          kind: "incumbent",
          label: d.incumbent.name,
          detail: `${MEMBER_TITLES[office]}, ${d.short_name} (${d.incumbent.party_code})`,
          forms: forms(d.incumbent.name),
        },
        [simplify(OFFICE_NAMES[office]), simplify(MEMBER_TITLES[office])],
      );
    }
  }
  for (const office of OFFICE_IDS) {
    for (const d of byOffice(office)) {
      for (const member of d.former_members) {
        const won = wonYears(member.first_won, member.last_won);
        const earlier = member.current_boundaries ? "" : ", earlier boundaries";
        add(
          {
            id: d.id,
            kind: "former",
            label: member.name,
            detail: `Former ${MEMBER_TITLES[office]}, ${d.short_name} (${member.party_code}), won ${won}${earlier}`,
            forms: forms(member.name),
          },
          [simplify(OFFICE_NAMES[office]), simplify(MEMBER_TITLES[office]), "former"],
        );
      }
    }
  }

  const containing = new Map<string, SearchEntry[]>();
  for (const town of atlas.municipalities) {
    const list: SearchEntry[] = [];
    for (const office of OFFICE_IDS) {
      for (const overlap of atlas.overlaps(town.id, office)) {
        const d = atlas.district(overlap.other);
        if (!d) continue;
        const share = overlap.selfWithinOther ? "all" : "part";
        list.push({
          id: d.id,
          kind: "contains",
          label: d.short_name,
          detail: `${OFFICE_NAMES[office]}, ${candidateLabel(d.incumbent)}, ${share} of ${town.name}`,
          forms: [],
          words: [],
          order: list.length,
        });
      }
    }
    if (list.length) containing.set(town.id, list);
  }
  return { entries, containing };
}

/** "2002-2006", or one year when the first and last wins were in the same year. */
function wonYears(first: string, last: string): string {
  const a = first.slice(0, 4);
  const b = last.slice(0, 4);
  return a === b ? a : `${a}-${b}`;
}

/**
 * The best matches, up to `limit`. Each town whose whole name is the query is
 * followed by the districts that contain it, which the limit does not cut.
 */
export function search(index: SearchIndex, query: string, limit = 10): SearchResult[] {
  const out: SearchResult[] = [];
  for (const result of rankedMatches(index.entries, query).slice(0, limit)) {
    out.push(result);
    if (result.entry.kind !== "municipality" || result.rank !== 0) continue;
    for (const entry of index.containing.get(result.entry.id) ?? []) out.push({ entry, rank: result.rank });
  }
  // A district listed both by its name and as containing a town keeps its
  // first, higher-ranked place.
  const seen = new Set<string>();
  return out.filter(({ entry }) => {
    if (entry.kind !== "district" && entry.kind !== "contains") return true;
    if (seen.has(entry.id)) return false;
    seen.add(entry.id);
    return true;
  });
}

function rankedMatches(entries: SearchEntry[], query: string): SearchResult[] {
  const queries = [...new Set([simplify(query), numeralForm(query)])].filter(Boolean);
  if (queries.length === 0) return [];
  const results: SearchResult[] = [];
  for (const entry of entries) {
    let best: number | null = null;
    for (const q of queries) {
      const rank = matchRank(entry, q);
      if (rank !== null && (best === null || rank < best)) best = rank;
    }
    if (best !== null) results.push({ entry, rank: best });
  }
  results.sort((a, b) => a.rank - b.rank || a.entry.order - b.entry.order);
  return results;
}

function matchRank(entry: SearchEntry, query: string): number | null {
  let best: number | null = null;
  for (const form of entry.forms) {
    let rank: number | null = null;
    if (form === query) rank = 0;
    else if (form.startsWith(query)) rank = 1;
    else if (form.includes(` ${query}`)) rank = 2;
    if (rank !== null && (best === null || rank < best)) best = rank;
  }
  if (best !== null) return best;
  const tokens = query.split(" ");
  if (tokens.length > 1 && tokens.every((t) => entry.words.some((w) => w.startsWith(t)))) {
    return 3;
  }
  return null;
}

function forms(...names: string[]): string[] {
  const out = new Set<string>();
  for (const name of names) {
    out.add(simplify(name));
    out.add(numeralForm(name));
  }
  return [...out];
}
