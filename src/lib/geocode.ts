// Street address search through the MassGIS geocoding service, which answers
// browser requests from the site's origin. Only text that looks like a street
// address is ever sent (see `looksLikeAddress`).
//
// The composite locator mixes address points with addresses interpolated
// along streets, and its suggestions include one entry per unit and entries
// with no house number. Suggestions are cleaned up and de-duplicated here, and
// locating prefers an address point over an interpolated address.

export const GEOCODER_URL =
  "https://arcgisserver.digital.mass.gov/arcgisserver/rest/services/MASSGIS_COMPOSITE_PRO/GeocodeServer";

/** How long to wait for the geocoder before calling it unavailable. */
export const GEOCODER_TIMEOUT_MS = 8000;
/** The most address suggestions shown. */
export const MAX_SUGGESTIONS = 5;
/** The lowest candidate score accepted when locating typed text. */
export const MIN_SCORE = 80;

/** A loose box around Massachusetts: [west, south, east, north]. */
export const MA_BOUNDS = [-73.6, 41.0, -69.8, 43.5] as const;

export function inMassachusettsBox(lng: number, lat: number): boolean {
  const [west, south, east, north] = MA_BOUNDS;
  return Number.isFinite(lng) && Number.isFinite(lat) && lng >= west && lng <= east && lat >= south && lat <= north;
}

export interface AddressSuggestion {
  /** The cleaned-up address shown to the user, e.g. "1 Ashburton Pl, Boston, MA 02108". */
  label: string;
  /** The geocoder's key for locating this suggestion quickly. */
  magicKey: string;
}

export interface AddressQuery {
  text: string;
  magicKey?: string;
}

export interface LocatedAddress {
  address: string;
  lng: number;
  lat: number;
}

/** What the search box needs from a geocoder, so tests can supply a fake. */
export interface Geocoder {
  suggest(text: string, signal?: AbortSignal): Promise<AddressSuggestion[]>;
  /** The best match for the query, or null when nothing matches well enough. */
  find(query: AddressQuery, signal?: AbortSignal): Promise<LocatedAddress | null>;
}

/** The geocoder could not be reached, failed, or did not answer in time. */
export class GeocodeError extends Error {
  constructor(reason: string) {
    super(`Address search is unavailable: ${reason}.`);
    this.name = "GeocodeError";
  }
}

const HOUSE_NUMBER = /^\d+[a-z]?(?:-\d+[a-z]?)?$/i;

/**
 * Whether a query looks like a street address: a house number (not an
 * ordinal such as "1st"), then at least three letters of a street name.
 */
export function looksLikeAddress(query: string): boolean {
  const [first, ...rest] = query.trim().split(/\s+/);
  if (!first || !HOUSE_NUMBER.test(first)) return false;
  return (rest.join(" ").match(/[a-z]/gi)?.length ?? 0) >= 3;
}

/**
 * "1 ASHBURTON PL (#12-Rm 900), BOSTON, MA, 02108" becomes
 * "1 Ashburton Pl, Boston, MA 02108": units dropped, words in title case, and
 * the ZIP code after the state. Returns null for a suggestion without a house
 * number, which would locate a whole street.
 */
export function cleanSuggestion(text: string): string | null {
  const parts = text
    .replace(/\s*\(#[^)]*\)/g, "")
    .split(",")
    .map((p) => p.trim())
    .filter((p) => p && !p.startsWith("#"));
  if (parts.length < 2 || !/^\d/.test(parts[0])) return null;
  let zip = "";
  if (/^\d{5}(-\d{4})?$/.test(parts.at(-1)!)) zip = parts.pop()!;
  let state = "";
  if (/^[A-Z]{2}$/i.test(parts.at(-1)!) && parts.length > 2) state = parts.pop()!.toUpperCase();
  const words = parts.map(titleCase);
  const tail = [state, zip].filter(Boolean).join(" ");
  return tail ? `${words.join(", ")}, ${tail}` : words.join(", ");
}

/** Title case by word; "6A" keeps its letter in capitals, "1ST" becomes "1st". */
function titleCase(text: string): string {
  return text.replace(/[A-Za-z0-9']+/g, (word) => {
    if (/^\d+(st|nd|rd|th)$/i.test(word)) return word.toLowerCase();
    if (/\d/.test(word)) return word.toUpperCase();
    return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
  });
}

type Fetcher = (url: string, init?: RequestInit) => Promise<Response>;

interface ArcGisSuggestions {
  suggestions?: { text: string; magicKey: string; isCollection?: boolean }[];
  error?: { message?: string };
}

interface ArcGisCandidates {
  candidates?: {
    address: string;
    score: number;
    location: { x: number; y: number };
    attributes?: { Addr_type?: string };
  }[];
  error?: { message?: string };
}

/** Address types that give a house, as opposed to a street, ZIP code, or town. */
const HOUSE_TYPES = ["PointAddress", "Subaddress", "StreetAddress"];

export function massGisGeocoder(fetcher: Fetcher = (url, init) => fetch(url, init)): Geocoder {
  async function request<T extends { error?: { message?: string } }>(
    operation: string,
    params: Record<string, string>,
    signal?: AbortSignal,
  ): Promise<T> {
    const url = `${GEOCODER_URL}/${operation}?${new URLSearchParams({ ...params, f: "json" })}`;
    const controller = new AbortController();
    let timedOut = false;
    const timer = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, GEOCODER_TIMEOUT_MS);
    const forward = () => controller.abort();
    signal?.addEventListener("abort", forward);
    try {
      let response: Response;
      try {
        response = await fetcher(url, { signal: controller.signal });
      } catch (error) {
        if (timedOut) throw new GeocodeError("no answer in time");
        if (signal?.aborted) throw error;
        throw new GeocodeError(error instanceof Error ? error.message : "network error");
      }
      if (!response.ok) throw new GeocodeError(`HTTP ${response.status}`);
      let body: T;
      try {
        body = (await response.json()) as T;
      } catch {
        throw new GeocodeError("the answer was not valid JSON");
      }
      if (body.error) throw new GeocodeError(body.error.message ?? "the service reported an error");
      return body;
    } finally {
      clearTimeout(timer);
      signal?.removeEventListener("abort", forward);
    }
  }

  return {
    async suggest(text, signal) {
      const body = await request<ArcGisSuggestions>("suggest", { text, maxSuggestions: "10" }, signal);
      const seen = new Set<string>();
      const out: AddressSuggestion[] = [];
      for (const s of body.suggestions ?? []) {
        if (s.isCollection) continue;
        const label = cleanSuggestion(s.text);
        if (!label || seen.has(label)) continue;
        seen.add(label);
        out.push({ label, magicKey: s.magicKey });
        if (out.length === MAX_SUGGESTIONS) break;
      }
      return out;
    },

    async find(query, signal) {
      const params: Record<string, string> = {
        SingleLine: query.text,
        outSR: "4326",
        maxLocations: "5",
        outFields: "Addr_type",
      };
      if (query.magicKey) params.magicKey = query.magicKey;
      const body = await request<ArcGisCandidates>("findAddressCandidates", params, signal);
      const candidates = (body.candidates ?? []).filter(
        (c) =>
          c.score >= MIN_SCORE &&
          HOUSE_TYPES.includes(c.attributes?.Addr_type ?? "PointAddress") &&
          // The service sometimes places a building with units at the pole.
          inMassachusettsBox(c.location.x, c.location.y),
      );
      // An address point is where the house is; an interpolated one is a guess.
      const best =
        candidates.find((c) => c.attributes?.Addr_type !== "StreetAddress") ?? candidates[0];
      if (!best) return null;
      return {
        address: cleanSuggestion(best.address) ?? query.text,
        lng: best.location.x,
        lat: best.location.y,
      };
    },
  };
}
