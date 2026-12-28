// State shared by the whole atlas once the startup files have loaded: the data
// indexes, the view, the feature highlighted from a table, and the files that
// load on demand.
import { getContext, setContext } from "svelte";
import { PrecinctIndex, type Atlas } from "./data/atlas";
import { GeometryIndex, type AreaFeature } from "./data/geo";
import { locate, type PointLocation } from "./data/locate";
import { electionsPath, type DataLoader } from "./data/loader";
import type { OfficeElectionsFile } from "./data/types";
import { OFFICE_IDS, type OfficeId } from "./layers";
import { massGisGeocoder, type Geocoder, type LocatedAddress } from "./geocode";
import { buildIndex, type SearchIndex } from "./search";
import { roundPoint } from "./state/view";
import { ViewStore, type HistoryPort } from "./state/store.svelte";

export type LoadStatus = "idle" | "loading" | "ready" | "error";

/** A file that loads on demand, with its status for the page to show. */
export class Resource<T> {
  status = $state<LoadStatus>("idle");
  value = $state.raw<T | null>(null);
  error = $state.raw<Error | null>(null);
  #start: () => Promise<T>;
  #value: T | undefined;
  #pending: Promise<T> | null = null;

  constructor(start: () => Promise<T>) {
    this.#start = start;
  }

  /**
   * Start loading if needed. Reads no reactive state, so an effect that calls
   * it does not re-run, or retry, when the status changes.
   */
  load(): Promise<T> {
    if (this.#value !== undefined) return Promise.resolve(this.#value);
    if (this.#pending) return this.#pending;
    this.status = "loading";
    this.error = null;
    this.#pending = this.#start().then(
      (value) => {
        this.#value = value;
        this.#pending = null;
        this.value = value;
        this.status = "ready";
        return value;
      },
      (error: unknown) => {
        this.#pending = null;
        this.error = error instanceof Error ? error : new Error(String(error));
        this.status = "error";
        throw error;
      },
    );
    return this.#pending;
  }

  /** Load, ignoring failures, which the status reports. */
  ensure(): void {
    this.load().catch(() => {});
  }
}

export class AppState {
  readonly atlas: Atlas;
  readonly loader: DataLoader;
  readonly view: ViewStore;
  readonly geometry: GeometryIndex;
  readonly searchIndex: SearchIndex;
  readonly precinctShapes: Resource<AreaFeature[]>;
  readonly precinctRows: Resource<PrecinctIndex>;
  readonly elections: Record<OfficeId, Resource<OfficeElectionsFile>>;
  /** A feature to outline on the map while its table row is hovered or focused. */
  highlight = $state<string | null>(null);
  /** Counts requests to fit the map to the whole state; the map watches it. */
  stateFit = $state(0);
  /** Counts requests to fit the map to the pinned point; the map watches it. */
  pinFit = $state(0);
  readonly geocoder: Geocoder;
  /**
   * The street address last located, with its rounded point. Kept only in
   * memory, never in the URL; shown while the URL's point matches.
   */
  #located = $state.raw<{ at: [number, number]; address: string } | null>(null);

  /** What contains the pinned point, or null with no pin or a pin in no town. */
  readonly location: PointLocation | null = $derived.by(() => {
    const at = this.view.at;
    return at ? locate(this.geometry, at[1], at[0]) : null;
  });

  constructor(atlas: Atlas, loader: DataLoader, history: HistoryPort, geocoder: Geocoder = massGisGeocoder()) {
    this.geocoder = geocoder;
    this.atlas = atlas;
    this.loader = loader;
    this.view = new ViewStore(history);
    this.geometry = new GeometryIndex(atlas.boundaries);
    this.searchIndex = buildIndex(atlas);
    this.precinctShapes = new Resource(async () =>
      this.geometry.addPrecincts(await loader.load("precincts.topojson")),
    );
    this.precinctRows = new Resource(async () => new PrecinctIndex(await loader.load("precincts.json")));
    this.elections = Object.fromEntries(
      OFFICE_IDS.map((office) => [office, new Resource(() => loader.load(electionsPath(office)))]),
    ) as Record<OfficeId, Resource<OfficeElectionsFile>>;
  }

  choose = (id: string, tab?: string): void => {
    this.highlight = null;
    this.view.select(id, tab);
  };

  /** Restore the default view and show the whole state. */
  resetView = (): void => {
    this.highlight = null;
    this.view.reset();
    this.requestStateFit();
  };

  /** The street address for the current pin, when this session located it. */
  get pinnedAddress(): string | null {
    const at = this.view.at;
    const located = this.#located;
    return at && located && located.at[0] === at[0] && located.at[1] === at[1] ? located.address : null;
  }

  /** What to call the pin: the street address, or the town for a shared link. */
  get pinLabel(): string | null {
    const location = this.location;
    if (!location) return null;
    const town = this.atlas.municipality(location.town.id)?.name ?? "Massachusetts";
    return this.pinnedAddress ?? `Pinned location in ${town}`;
  }

  /**
   * Pin a located address and show what contains it. Returns a message when
   * the point is not in a Massachusetts city or town, and pins nothing.
   */
  locateAddress = (found: LocatedAddress): string | null => {
    const at = roundPoint([found.lat, found.lng]);
    if (!at || !locate(this.geometry, at[1], at[0])) {
      return "That address is not inside a Massachusetts city or town.";
    }
    this.highlight = null;
    this.#located = { at, address: found.address };
    this.view.locate(at);
    this.pinFit++;
    return null;
  };

  /** Load what the address panel's precinct row needs. */
  loadPrecinctLookup = (): void => {
    this.precinctShapes.ensure();
    this.precinctRows.ensure();
  };

  /** Ask the map to show the whole state, leaving the view state alone. */
  requestStateFit = (): void => {
    this.stateFit++;
  };

  hover = (id: string | null): void => {
    this.highlight = id;
  };

  /** Stop hovering `id`, unless another feature is highlighted by now. */
  unhover = (id: string): void => {
    if (this.highlight === id) this.highlight = null;
  };

  destroy(): void {
    this.view.destroy();
  }
}

const KEY = Symbol("atlas-app");

export function setApp(app: AppState): void {
  setContext(KEY, app);
}

export function getApp(): AppState {
  const app = getContext<AppState | undefined>(KEY);
  if (!app) throw new Error("getApp() called outside the atlas");
  return app;
}
