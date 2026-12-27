// Loads the published data files. URLs resolve against the document's base, so
// the same build works at /mapoli-website/ and at the root of a domain. Each
// file is fetched once; a failed load is forgotten so that a retry fetches again.
import type {
  DistrictsFile,
  Manifest,
  MunicipalitiesFile,
  OfficeElectionsFile,
  OverlapsFile,
  PrecinctsFile,
  TopologyFile,
} from "./types";
import { OFFICE_NAMES, type OfficeId } from "../layers";

export interface DataFiles {
  "manifest.json": Manifest;
  "boundaries.topojson": TopologyFile;
  "districts.json": DistrictsFile;
  "municipalities.json": MunicipalitiesFile;
  "overlaps.json": OverlapsFile;
  "precincts.topojson": TopologyFile;
  "precincts.json": PrecinctsFile;
  "elections/state-rep.json": OfficeElectionsFile;
  "elections/state-senate.json": OfficeElectionsFile;
  "elections/gov-council.json": OfficeElectionsFile;
  "elections/us-house.json": OfficeElectionsFile;
}
export type DataPath = keyof DataFiles;

export const STARTUP_FILES = [
  "manifest.json",
  "boundaries.topojson",
  "districts.json",
  "municipalities.json",
  "overlaps.json",
] as const satisfies readonly DataPath[];

export function electionsPath(office: OfficeId): DataPath {
  return `elections/${office}.json`;
}

/** What each file holds, for error messages. */
export function describeFile(path: string): string {
  const office = /^elections\/(.+)\.json$/.exec(path)?.[1];
  if (office && office in OFFICE_NAMES) {
    return `the ${OFFICE_NAMES[office as OfficeId]} election history`;
  }
  const names: Record<string, string> = {
    "manifest.json": "the build manifest",
    "boundaries.topojson": "the district and town boundaries",
    "districts.json": "the district data",
    "municipalities.json": "the city and town data",
    "overlaps.json": "the overlaps between layers",
    "precincts.topojson": "the precinct shapes",
    "precincts.json": "the precinct data",
  };
  return names[path] ?? path;
}

export class LoadError extends Error {
  readonly path: string;

  constructor(path: string, reason: string) {
    super(`Could not load ${describeFile(path)} (data/${path}): ${reason}.`);
    this.name = "LoadError";
    this.path = path;
  }
}

type Fetcher = (url: string) => Promise<Response>;

export class DataLoader {
  readonly base: string;
  #fetch: Fetcher;
  #cache = new Map<string, Promise<unknown>>();
  #done = new Set<string>();

  constructor(base: string = document.baseURI, fetcher: Fetcher = (url) => fetch(url)) {
    this.base = base;
    this.#fetch = fetcher;
  }

  url(path: string): string {
    return new URL(`data/${path}`, this.base).href;
  }

  /** Whether a file has finished loading. */
  has(path: DataPath): boolean {
    return this.#done.has(path);
  }

  load<P extends DataPath>(path: P): Promise<DataFiles[P]> {
    let pending = this.#cache.get(path);
    if (!pending) {
      pending = this.#request(path);
      this.#cache.set(path, pending);
      pending.then(
        () => this.#done.add(path),
        () => this.#cache.delete(path),
      );
    }
    return pending as Promise<DataFiles[P]>;
  }

  async #request(path: string): Promise<unknown> {
    let response: Response;
    try {
      response = await this.#fetch(this.url(path));
    } catch (error) {
      throw new LoadError(path, error instanceof Error ? error.message : "network error");
    }
    if (!response.ok) throw new LoadError(path, `HTTP ${response.status}`);
    try {
      return await response.json();
    } catch {
      throw new LoadError(path, "the file is not valid JSON");
    }
  }
}
