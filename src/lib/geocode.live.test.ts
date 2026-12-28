// @vitest-environment node
// Checks the real MassGIS geocoder. Skipped unless LIVE_GEOCODER=1:
//   LIVE_GEOCODER=1 npx vitest run src/lib/geocode.live.test.ts
import { describe, expect, test } from "vitest";
import { GEOCODER_URL, massGisGeocoder } from "./geocode";

const live = import.meta.env.LIVE_GEOCODER === "1";

describe.skipIf(!live)("MassGIS geocoder (live)", () => {
  test("suggests and locates the State House", async () => {
    const geocoder = massGisGeocoder();
    const suggestions = await geocoder.suggest("1 ashburton pl");
    const boston = suggestions.find((s) => s.label === "1 Ashburton Pl, Boston, MA 02108");
    expect(boston).toBeDefined();
    const found = await geocoder.find({ text: boston!.label, magicKey: boston!.magicKey });
    expect(found?.lat).toBeCloseTo(42.3593, 3);
    expect(found?.lng).toBeCloseTo(-71.0624, 3);
  });

  test.each(["https://bwbensonjr.github.io", "http://localhost:5173"])("allows requests from %s", async (origin) => {
    const response = await fetch(`${GEOCODER_URL}/suggest?text=1+ashburton+pl&f=json`, { headers: { Origin: origin } });
    expect(response.headers.get("access-control-allow-origin")).toBe(origin);
  });
});
