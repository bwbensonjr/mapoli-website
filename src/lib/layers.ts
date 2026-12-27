// The six map layers and the four offices, with their display names.
import type { PrecinctDistricts } from "./data/types";

export type LayerId =
  | "precinct"
  | "city-town"
  | "state-rep"
  | "state-senate"
  | "gov-council"
  | "us-house";
export type OfficeId = "state-rep" | "state-senate" | "gov-council" | "us-house";

export const LAYERS: readonly LayerId[] = [
  "precinct",
  "city-town",
  "state-rep",
  "state-senate",
  "gov-council",
  "us-house",
];
export const OFFICE_IDS: readonly OfficeId[] = [
  "state-rep",
  "state-senate",
  "gov-council",
  "us-house",
];

/** The name of each layer in controls, legends, and search results. */
export const LAYER_NAMES: Record<LayerId, string> = {
  precinct: "Precincts",
  "city-town": "Cities and towns",
  "state-rep": "State Representative",
  "state-senate": "State Senate",
  "gov-council": "Governor's Council",
  "us-house": "U.S. House",
};

/** What one feature of each layer is called. */
export const FEATURE_KINDS: Record<LayerId, string> = {
  precinct: "Precinct",
  "city-town": "City or town",
  "state-rep": "State Representative district",
  "state-senate": "State Senate district",
  "gov-council": "Governor's Council district",
  "us-house": "U.S. House district",
};

/** The office names used in the data, e.g. "State Representative". */
export const OFFICE_NAMES: Record<OfficeId, string> = {
  "state-rep": "State Representative",
  "state-senate": "State Senate",
  "gov-council": "Governor's Council",
  "us-house": "U.S. House",
};

/** What the holder of each office is called, e.g. "State Senator". */
export const MEMBER_TITLES: Record<OfficeId, string> = {
  "state-rep": "State Representative",
  "state-senate": "State Senator",
  "gov-council": "Governor's Councillor",
  "us-house": "U.S. Representative",
};

/** The precinct and municipality count fields for each office. */
export const OFFICE_COLUMNS: Record<OfficeId, keyof PrecinctDistricts> = {
  "state-rep": "state_rep",
  "state-senate": "state_senate",
  "gov-council": "gov_council",
  "us-house": "us_house",
};

export function isLayer(value: unknown): value is LayerId {
  return typeof value === "string" && (LAYERS as readonly string[]).includes(value);
}

export function isOffice(value: unknown): value is OfficeId {
  return typeof value === "string" && (OFFICE_IDS as readonly string[]).includes(value);
}

/** The layer of a feature identifier such as "state-rep/tenth-suffolk", or null. */
export function layerOf(id: string): LayerId | null {
  const layer = id.split("/", 1)[0];
  return isLayer(layer) ? layer : null;
}
