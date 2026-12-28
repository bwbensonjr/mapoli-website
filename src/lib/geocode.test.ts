import { afterEach, describe, expect, test, vi } from "vitest";
import {
  cleanSuggestion,
  GEOCODER_TIMEOUT_MS,
  GEOCODER_URL,
  GeocodeError,
  looksLikeAddress,
  massGisGeocoder,
} from "./geocode";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

describe("looksLikeAddress", () => {
  test.each([
    ["1 ashburton pl", true],
    ["24 Beacon St Boston", true],
    ["12-14 elm st", true],
    ["12A main st", true],
    ["1st suffolk", false],
    ["10th middlesex", false],
    ["12 ma", false],
    ["12", false],
    ["Eldridge", false],
    ["boston 02108", false],
  ])("%s", (query, expected) => {
    expect(looksLikeAddress(query)).toBe(expected);
  });
});

describe("cleanSuggestion", () => {
  test("drops units and title-cases", () => {
    expect(cleanSuggestion("1 ASHBURTON PL (#12-Rm 900), BOSTON, MA, 02108")).toBe(
      "1 Ashburton Pl, Boston, MA 02108",
    );
    expect(cleanSuggestion("1 ASHBURTON PL, #12, BOSTON, MA, 02108")).toBe("1 Ashburton Pl, Boston, MA 02108");
    expect(cleanSuggestion("12 1ST ST, O'BRIEN WAY, MA, 01000")).toBe("12 1st St, O'brien Way, MA 01000");
    expect(cleanSuggestion("35 ROUTE 6A, YARMOUTH, MA, 02675")).toBe("35 Route 6A, Yarmouth, MA 02675");
  });

  test("rejects a street without a house number", () => {
    expect(cleanSuggestion("DORCHESTER AVE, BOSTON, MA, 02110")).toBeNull();
  });
});

describe("massGisGeocoder", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  test("suggest sends the text and de-duplicates units", async () => {
    const fetcher = vi.fn(async (_url: string) =>
      json({
        suggestions: [
          { text: "1 ASHBURTON PL, #12, BOSTON, MA, 02108", magicKey: "a" },
          { text: "1 ASHBURTON PL, #17, BOSTON, MA, 02108", magicKey: "b" },
          { text: "1 ASHBURTON PL, CAMBRIDGE, MA, 02139", magicKey: "c" },
          { text: "ASHBURTON PL, BOSTON, MA, 02108", magicKey: "d" },
        ],
      }),
    );
    const result = await massGisGeocoder(fetcher).suggest("1 ashburton pl");
    expect(result).toEqual([
      { label: "1 Ashburton Pl, Boston, MA 02108", magicKey: "a" },
      { label: "1 Ashburton Pl, Cambridge, MA 02139", magicKey: "c" },
    ]);
    const url = new URL(fetcher.mock.calls[0][0]);
    expect(url.origin + url.pathname).toBe(`${GEOCODER_URL}/suggest`);
    expect(url.searchParams.get("text")).toBe("1 ashburton pl");
  });

  test("find prefers an address point and rounds nothing", async () => {
    const fetcher = vi.fn(async (_url: string) =>
      json({
        candidates: [
          { address: "24 BEACON ST, BOSTON, MA, 02108", score: 100, location: { x: -71.0632, y: 42.3576 }, attributes: { Addr_type: "StreetAddress" } },
          { address: "24 BEACON ST, BOSTON, MA, 02108", score: 100, location: { x: -71.06375, y: 42.3583 }, attributes: { Addr_type: "PointAddress" } },
        ],
      }),
    );
    const found = await massGisGeocoder(fetcher).find({ text: "24 Beacon St, Boston, MA 02108", magicKey: "k" });
    expect(found).toEqual({ address: "24 Beacon St, Boston, MA 02108", lng: -71.06375, lat: 42.3583 });
    const url = new URL(fetcher.mock.calls[0][0]);
    expect(url.searchParams.get("magicKey")).toBe("k");
    expect(url.searchParams.get("outSR")).toBe("4326");
  });

  test("find skips a candidate placed outside Massachusetts", async () => {
    const fetcher = async () =>
      json({
        candidates: [
          { address: "1 ASHBURTON PL, BOSTON, MA, 02108", score: 100, location: { x: -62.47, y: 89.99 }, attributes: { Addr_type: "PointAddress" } },
          { address: "1 ASHBURTON PL, #12, BOSTON, MA, 02108", score: 100, location: { x: -71.06235, y: 42.35939 }, attributes: { Addr_type: "Subaddress" } },
        ],
      });
    expect(await massGisGeocoder(fetcher).find({ text: "1 Ashburton Pl, Boston, MA 02108" })).toEqual({
      address: "1 Ashburton Pl, Boston, MA 02108",
      lng: -71.06235,
      lat: 42.35939,
    });
  });

  test("find returns null for no candidates or a low score", async () => {
    expect(await massGisGeocoder(async () => json({ candidates: [] })).find({ text: "99999 nowhere rd" })).toBeNull();
    const low = async () =>
      json({ candidates: [{ address: "9 X ST, Y, MA, 01000", score: 60, location: { x: -71, y: 42 } }] });
    expect(await massGisGeocoder(low).find({ text: "9 x st" })).toBeNull();
  });

  test("HTTP and service errors become GeocodeError", async () => {
    await expect(massGisGeocoder(async () => json({}, 500)).suggest("1 main st")).rejects.toBeInstanceOf(GeocodeError);
    await expect(
      massGisGeocoder(async () => json({ error: { code: 400, message: "Unable to complete operation." } })).suggest(
        "1 main st",
      ),
    ).rejects.toThrow("Unable to complete operation.");
    await expect(
      massGisGeocoder(async () => {
        throw new TypeError("Failed to fetch");
      }).suggest("1 main st"),
    ).rejects.toBeInstanceOf(GeocodeError);
  });

  test("a slow answer times out", async () => {
    vi.useFakeTimers();
    const hang = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const pending = massGisGeocoder(hang).suggest("1 main st");
    const assertion = expect(pending).rejects.toThrow("no answer in time");
    await vi.advanceTimersByTimeAsync(GEOCODER_TIMEOUT_MS);
    await assertion;
  });

  test("a caller's abort is passed through, not reported as unavailable", async () => {
    const hang = (_url: string, init?: RequestInit) =>
      new Promise<Response>((_, reject) => {
        init?.signal?.addEventListener("abort", () => reject(new DOMException("aborted", "AbortError")));
      });
    const controller = new AbortController();
    const pending = massGisGeocoder(hang).suggest("1 main st", controller.signal);
    controller.abort();
    await expect(pending).rejects.toHaveProperty("name", "AbortError");
  });
});
