// Indexes over the startup files and the on-demand precinct rows.
import { layerOf, OFFICE_COLUMNS, OFFICE_IDS, type LayerId, type OfficeId } from "../layers";
import { STARTUP_FILES, type DataLoader } from "./loader";
import type {
  District,
  DistrictsFile,
  Manifest,
  MunicipalitiesFile,
  Municipality,
  Office,
  OverlapsFile,
  Precinct,
  PrecinctsFile,
  TopologyFile,
} from "./types";

/** One feature's overlap with a feature of another layer, seen from the first. */
export interface Overlap {
  other: string;
  population: number;
  precincts: number;
  /** Shared population over this feature's population. */
  shareOfSelf: number | null;
  /** Shared population over the other feature's population. */
  shareOfOther: number | null;
  selfWithinOther: boolean;
  otherWithinSelf: boolean;
}

export interface StartupFiles {
  manifest: Manifest;
  boundaries: TopologyFile;
  districts: DistrictsFile;
  municipalities: MunicipalitiesFile;
  overlaps: OverlapsFile;
}

export class Atlas {
  readonly manifest: Manifest;
  readonly boundaries: TopologyFile;
  readonly offices: Office[];
  readonly districts: District[];
  readonly municipalities: Municipality[];
  readonly censusYear: number;
  readonly pviYear: number;
  #districts = new Map<string, District>();
  #municipalities = new Map<string, Municipality>();
  #overlaps = new Map<string, Overlap[]>();

  constructor(files: StartupFiles) {
    this.manifest = files.manifest;
    this.boundaries = files.boundaries;
    this.offices = files.districts.offices;
    this.districts = files.districts.districts;
    this.municipalities = files.municipalities.municipalities;
    this.censusYear = files.districts.census_year;
    this.pviYear = files.districts.pvi_year;
    for (const d of this.districts) this.#districts.set(d.id, d);
    for (const m of this.municipalities) this.#municipalities.set(m.id, m);
    for (const pair of files.overlaps.pairs) {
      for (const row of pair.rows) {
        this.#addOverlap(row.a, pair.b_layer, {
          other: row.b,
          population: row.population,
          precincts: row.precincts,
          shareOfSelf: row.share_of_a,
          shareOfOther: row.share_of_b,
          selfWithinOther: row.a_within_b,
          otherWithinSelf: row.b_within_a,
        });
        this.#addOverlap(row.b, pair.a_layer, {
          other: row.a,
          population: row.population,
          precincts: row.precincts,
          shareOfSelf: row.share_of_b,
          shareOfOther: row.share_of_a,
          selfWithinOther: row.b_within_a,
          otherWithinSelf: row.a_within_b,
        });
      }
    }
    for (const list of this.#overlaps.values()) {
      list.sort((x, y) => y.population - x.population || x.other.localeCompare(y.other));
    }
  }

  district(id: string): District | undefined {
    return this.#districts.get(id);
  }

  municipality(id: string): Municipality | undefined {
    return this.#municipalities.get(id);
  }

  office(id: OfficeId): Office {
    const office = this.offices.find((o) => o.id === id);
    if (!office) throw new Error(`no office ${id}`);
    return office;
  }

  /** An office's districts in official order. */
  districtsOf(office: OfficeId): District[] {
    return this.districts.filter((d) => d.office === office);
  }

  /** The features of `layer` that share population with `id`, largest first. */
  overlaps(id: string, layer: LayerId): Overlap[] {
    return this.#overlaps.get(`${id}|${layer}`) ?? [];
  }

  /** Whether a town or district exists. Precincts are checked against their own index. */
  has(id: string): boolean {
    return this.#districts.has(id) || this.#municipalities.has(id);
  }

  /** The short name of a town or district, such as "Lowell" or "10th Suffolk". */
  name(id: string): string {
    return this.#districts.get(id)?.short_name ?? this.#municipalities.get(id)?.name ?? id;
  }

  #addOverlap(id: string, otherLayer: LayerId, overlap: Overlap): void {
    const key = `${id}|${otherLayer}`;
    const list = this.#overlaps.get(key);
    if (list) list.push(overlap);
    else this.#overlaps.set(key, [overlap]);
  }
}

export async function loadAtlas(loader: DataLoader): Promise<Atlas> {
  const [manifest, boundaries, districts, municipalities, overlaps] = await Promise.all(
    STARTUP_FILES.map((path) => loader.load(path)),
  );
  return new Atlas({
    manifest: manifest as Manifest,
    boundaries: boundaries as TopologyFile,
    districts: districts as DistrictsFile,
    municipalities: municipalities as MunicipalitiesFile,
    overlaps: overlaps as OverlapsFile,
  });
}

export class PrecinctIndex {
  readonly precincts: Precinct[];
  #byId = new Map<string, Precinct>();
  #byGroup = new Map<string, Precinct[]>();

  constructor(file: PrecinctsFile) {
    this.precincts = [...file.precincts].sort(comparePrecincts);
    for (const p of this.precincts) {
      this.#byId.set(p.id, p);
      this.#add(p.municipality, p);
      for (const office of OFFICE_IDS) this.#add(p.districts[OFFICE_COLUMNS[office]], p);
    }
  }

  get(id: string): Precinct | undefined {
    return this.#byId.get(id);
  }

  /** The precincts of a town or district, by ward and then precinct number. */
  in(id: string): Precinct[] {
    return this.#byGroup.get(id) ?? [];
  }

  #add(key: string, precinct: Precinct): void {
    const list = this.#byGroup.get(key);
    if (list) list.push(precinct);
    else this.#byGroup.set(key, [precinct]);
  }
}

const collator = new Intl.Collator("en", { numeric: true });

/** Sort precincts by town, ward, then precinct, comparing numbers as numbers. */
export function comparePrecincts(a: Precinct, b: Precinct): number {
  return (
    collator.compare(a.city_town, b.city_town) ||
    collator.compare(a.ward ?? "", b.ward ?? "") ||
    collator.compare(a.precinct, b.precinct)
  );
}

export function isPrecinctId(id: string): boolean {
  return layerOf(id) === "precinct";
}
