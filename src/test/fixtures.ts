// Small hand-made data files for unit and component tests.
import { Atlas } from "../lib/data/atlas";
import type {
  District,
  DistrictsFile,
  Election,
  FormerMember,
  Manifest,
  Municipality,
  MunicipalitiesFile,
  OverlapPair,
  Precinct,
  PrecinctsFile,
  TopologyFile,
} from "../lib/data/types";
import { OFFICE_NAMES, type OfficeId } from "../lib/layers";
import type { HistoryPort } from "../lib/state/store.svelte";

const DEMOGRAPHICS = {
  area_sq_mi: 2.5,
  asian: 0.1,
  below_poverty: 0.12,
  black: 0.2,
  college_degree: 0.5,
  hispanic: 0.15,
  median_age: 35.2,
  median_household_income: 90000,
  minority: 0.45,
  population: 40000,
  white: 0.55,
  white_working_class: 0.2,
};

export function election(overrides: Partial<Election> = {}): Election {
  return {
    current_boundaries: true,
    date: "2024-11-05",
    dem: { city_town: "Boston", name: "Dana Doe", party: "Democratic", percent: 0.7, votes: 7000 },
    gop: { city_town: "Boston", name: "Riley Roe", party: "Republican", percent: 0.3, votes: 3000 },
    special: false,
    third_party: null,
    total_votes: 10000,
    winner: {
      city_town: "Boston",
      name: "Dana Doe",
      party: "Democratic",
      party_code: "D",
      percent: 0.7,
      role: "dem",
      votes: 7000,
    },
    ...overrides,
  };
}

export function district(
  office: OfficeId,
  slug: string,
  name: string,
  shortName: string,
  number: number,
  incumbent: string,
  party: "D" | "R" | "O" = "D",
  formerMembers: FormerMember[] = [],
): District {
  return {
    counts: { municipalities: 1, precincts: 10 },
    demographics: { ...DEMOGRAPHICS, density_type: "high" },
    former_members: formerMembers,
    id: `${office}/${slug}`,
    incumbent: {
      city_town: "Boston",
      elected: "2024-11-05",
      name: incumbent,
      party: party === "D" ? "Democratic" : party === "R" ? "Republican" : "Unenrolled",
      party_code: party,
      special: false,
    },
    latest_election: election(),
    name,
    number,
    office,
    pvi: { label: "D+20", value: 20.4 },
    pvi_history: [
      { current_boundaries: true, label: "D+20", value: 20.4, year: 2024 },
      { current_boundaries: false, label: "D+18", value: 18.1, year: 2020 },
    ],
    short_name: shortName,
    summary: { effective_date: "2025-01-01", text: `${name} is a district.` },
  };
}

export function municipality(slug: string, name: string, county: string | null): Municipality {
  return {
    counts: { gov_council: 1, precincts: 4, state_rep: 1, state_senate: 1, us_house: 1 },
    county,
    demographics: { ...DEMOGRAPHICS },
    id: `city-town/${slug}`,
    name,
    presidential: [
      { dem_share: 0.6, dem_votes: 600, gop_votes: 400, pvi: null, year: 2012 },
      { dem_share: 0.62, dem_votes: 620, gop_votes: 380, pvi: { label: "D+11", value: 10.6 }, year: 2016 },
    ],
    pvi: { label: "D+11", value: 10.6 },
  };
}

export function precinct(town: string, townName: string, ward: string | null, number: string): Precinct {
  const short = ward ? `${ward}-${number}` : number;
  return {
    city_town: townName,
    demographics: { ...DEMOGRAPHICS, population: 1000 },
    districts: {
      gov_council: "gov-council/fourth",
      state_rep: "state-rep/tenth-suffolk",
      state_senate: "state-senate/first-suffolk",
      us_house: "us-house/eighth",
    },
    id: `precinct/${town}-${short.toLowerCase()}`,
    municipality: `city-town/${town}`,
    name: ward ? `${townName} Ward ${ward} Precinct ${number}` : `${townName} Precinct ${number}`,
    precinct: number,
    presidential: [],
    pvi: null,
    short_name: short,
    ward,
  };
}

export const DISTRICTS: District[] = [
  district("state-rep", "first-suffolk", "First Suffolk", "1st Suffolk", 1, "Adrian Madaro"),
  district("state-rep", "tenth-suffolk", "Tenth Suffolk", "10th Suffolk", 10, "William MacGregor"),
  district("state-rep", "twenty-first-middlesex", "Twenty-First Middlesex", "21st Middlesex", 21, "Kenneth Gordon"),
  district("state-rep", "third-berkshire", "Third Berkshire", "3rd Berkshire", 3, "Leigh Davis"),
  district("state-senate", "first-suffolk", "First Suffolk", "1st Suffolk", 1, "Nick Collins"),
  district("state-senate", "first-middlesex", "First Middlesex", "1st Middlesex", 1, "Edward Kennedy"),
  district("state-rep", "thirty-seventh-middlesex", "Thirty-Seventh Middlesex", "37th Middlesex", 37, "Danillo A. Sena", "D", [
    { current_boundaries: false, first_won: "2008-11-04", last_won: "2018-11-06", name: "Jennifer E. Benson", party_code: "D" },
    { current_boundaries: false, first_won: "2002-11-05", last_won: "2006-11-07", name: "James B. Eldridge", party_code: "D" },
  ]),
  district("state-senate", "middlesex-and-worcester", "Middlesex and Worcester", "Middlesex and Worcester", 20, "James B. Eldridge", "D", [
    { current_boundaries: true, first_won: "2022-11-08", last_won: "2022-11-08", name: "Pat Former", party_code: "R" },
  ]),
  district("gov-council", "fourth", "Fourth District", "4th District", 4, "Christopher Iannella"),
  district("us-house", "eighth", "Eighth District", "8th District", 8, "Stephen Lynch"),
];

export const MUNICIPALITIES: Municipality[] = [
  municipality("boston", "Boston", "Suffolk"),
  municipality("bourne", "Bourne", "Barnstable"),
  municipality("lowell", "Lowell", "Middlesex"),
  municipality("watertown", "Watertown", "Middlesex"),
  municipality("west-boylston", "West Boylston", "Worcester"),
];

export const OVERLAPS: OverlapPair[] = [
  {
    a_layer: "city-town",
    b_layer: "state-rep",
    rows: [
      {
        a: "city-town/boston",
        a_within_b: false,
        b: "state-rep/tenth-suffolk",
        b_within_a: true,
        population: 40000,
        precincts: 20,
        share_of_a: 0.06,
        share_of_b: 1,
      },
      {
        a: "city-town/boston",
        a_within_b: false,
        b: "state-rep/first-suffolk",
        b_within_a: true,
        population: 42000,
        precincts: 22,
        share_of_a: 0.063,
        share_of_b: 1,
      },
      {
        a: "city-town/watertown",
        a_within_b: false,
        b: "state-rep/twenty-first-middlesex",
        b_within_a: false,
        population: 20000,
        precincts: 8,
        share_of_a: 0.6,
        share_of_b: 0.5,
      },
    ],
  },
  {
    a_layer: "city-town",
    b_layer: "state-senate",
    rows: [
      {
        a: "city-town/watertown",
        a_within_b: true,
        b: "state-senate/first-middlesex",
        b_within_a: false,
        population: 35000,
        precincts: 12,
        share_of_a: 1,
        share_of_b: 0.2,
      },
    ],
  },
  {
    a_layer: "state-rep",
    b_layer: "state-senate",
    rows: [
      {
        a: "state-rep/tenth-suffolk",
        a_within_b: false,
        b: "state-senate/first-suffolk",
        b_within_a: false,
        population: 12000,
        precincts: 6,
        share_of_a: 0.3,
        share_of_b: 0.07,
      },
    ],
  },
];

export const MANIFEST: Manifest = {
  as_of: "2026-12-27",
  built_at: "2026-12-27T21:35:12Z",
  census_year: 2024,
  inputs: [],
  known_gaps: [],
  latest_election_date: "2026-11-03",
  outputs: [],
  pipeline_version: "test",
  presidential_years: [2012, 2016, 2020, 2024],
  pvi_year: 2024,
  redistricting_year: 2021,
  schema_version: 1,
  source: "https://bwbensonjr.github.io/ma-election-db/data/",
  summary_digest: "0",
  warnings: [],
};

export const EMPTY_TOPOLOGY: TopologyFile = {
  arcs: [],
  objects: {},
  transform: { scale: [1, 1], translate: [0, 0] },
  type: "Topology",
};

/** [west, south, east, north] boxes, by layer and feature id. */
export type BoxLayers = Partial<Record<string, Record<string, [number, number, number, number]>>>;

/**
 * A topology of rectangles. Coordinates are delta-encoded with a unit
 * transform, as topojson-client expects.
 */
export function boxTopology(layers: BoxLayers): TopologyFile {
  const arcs: [number, number][][] = [];
  const objects: TopologyFile["objects"] = {};
  for (const [layer, boxes] of Object.entries(layers)) {
    objects[layer] = {
      type: "GeometryCollection",
      geometries: Object.entries(boxes ?? {}).map(([id, [w, s, e, n]]) => {
        const ring: [number, number][] = [[w, s], [e, s], [e, n], [w, n], [w, s]];
        arcs.push(ring.map((p, i) => (i === 0 ? p : [p[0] - ring[i - 1][0], p[1] - ring[i - 1][1]])));
        return { type: "Polygon", id, arcs: [[arcs.length - 1]], properties: { lx: (w + e) / 2, ly: (s + n) / 2 } };
      }),
    };
  }
  return { type: "Topology", arcs, objects, transform: { scale: [1, 1], translate: [0, 0] } };
}

/**
 * Boston as a box split down the middle at longitude -71.05: 1st Suffolk and
 * precinct 1-1 to the west, 10th Suffolk and precinct 1-2 to the east, with
 * one Senate, Council, and House district over all of it. Lowell sits apart.
 */
export const BOSTON_BOXES: BoxLayers = {
  "city-town": {
    "city-town/boston": [-71.1, 42.3, -71.0, 42.4],
    "city-town/lowell": [-71.4, 42.6, -71.3, 42.7],
  },
  "state-rep": {
    "state-rep/first-suffolk": [-71.1, 42.3, -71.05, 42.4],
    "state-rep/tenth-suffolk": [-71.05, 42.3, -71.0, 42.4],
  },
  "state-senate": { "state-senate/first-suffolk": [-71.1, 42.3, -71.0, 42.4] },
  "gov-council": { "gov-council/fourth": [-71.1, 42.3, -71.0, 42.4] },
  "us-house": { "us-house/eighth": [-71.1, 42.3, -71.0, 42.4] },
};

export const BOSTON_PRECINCT_BOXES: BoxLayers = {
  precinct: {
    "precinct/boston-1-1": [-71.1, 42.3, -71.05, 42.4],
    "precinct/boston-1-2": [-71.05, 42.3, -71.0, 42.4],
  },
};

export function districtsFile(districts: District[] = DISTRICTS): DistrictsFile {
  const offices = (Object.keys(OFFICE_NAMES) as OfficeId[]).map((id) => ({
    current_boundaries_since: "2022-11-08",
    district_count: districts.filter((d) => d.office === id).length,
    id,
    name: OFFICE_NAMES[id],
  }));
  return { census_year: 2024, districts, offices, pvi_year: 2024, schema_version: 1 };
}

export function municipalitiesFile(municipalities: Municipality[] = MUNICIPALITIES): MunicipalitiesFile {
  return { census_year: 2024, municipalities, pvi_year: 2024, schema_version: 1 };
}

export function precinctsFile(precincts: Precinct[]): PrecinctsFile {
  return { census_year: 2024, precincts, pvi_year: 2024, schema_version: 1 };
}

export function testAtlas(): Atlas {
  return new Atlas({
    manifest: MANIFEST,
    boundaries: EMPTY_TOPOLOGY,
    districts: districtsFile(),
    municipalities: municipalitiesFile(),
    overlaps: { census_year: 2024, pairs: OVERLAPS, schema_version: 1 },
  });
}

/** History in memory, with Back and Forward. */
export class FakeHistory implements HistoryPort {
  entries: string[];
  index = 0;
  pushes = 0;
  #onPop: (() => void) | null = null;

  constructor(initial = "") {
    this.entries = [initial];
  }
  hash() {
    return this.entries[this.index];
  }
  push(hash: string) {
    this.entries = [...this.entries.slice(0, this.index + 1), hash];
    this.index += 1;
    this.pushes += 1;
  }
  replace(hash: string) {
    this.entries[this.index] = hash;
  }
  listen(onPop: () => void) {
    this.#onPop = onPop;
    return () => {
      this.#onPop = null;
    };
  }
  back() {
    this.index -= 1;
    this.#onPop?.();
  }
  forward() {
    this.index += 1;
    this.#onPop?.();
  }
}
