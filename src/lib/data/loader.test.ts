import { describe, expect, test, vi } from "vitest";
import { DataLoader, describeFile, LoadError } from "./loader";

function json(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

describe("DataLoader", () => {
  test("resolves data URLs against the document's base", () => {
    const loader = new DataLoader("https://example.test/mapoli-website/index.html");
    expect(loader.url("districts.json")).toBe(
      "https://example.test/mapoli-website/data/districts.json",
    );
    const atRoot = new DataLoader("https://atlas.example.test/");
    expect(atRoot.url("elections/state-rep.json")).toBe(
      "https://atlas.example.test/data/elections/state-rep.json",
    );
  });

  test("fetches each file once and shares the result", async () => {
    const fetcher = vi.fn(async () => json({ schema_version: 1 }));
    const loader = new DataLoader("https://example.test/", fetcher);
    const [a, b] = await Promise.all([
      loader.load("manifest.json"),
      loader.load("manifest.json"),
    ]);
    expect(a).toBe(b);
    expect(await loader.load("manifest.json")).toBe(a);
    expect(fetcher).toHaveBeenCalledTimes(1);
    expect(fetcher).toHaveBeenCalledWith("https://example.test/data/manifest.json");
    expect(loader.has("manifest.json")).toBe(true);
    expect(loader.has("districts.json")).toBe(false);
  });

  test("a failed load names the file and can be retried", async () => {
    const fetcher = vi
      .fn<(url: string) => Promise<Response>>()
      .mockResolvedValueOnce(new Response("missing", { status: 404 }))
      .mockResolvedValueOnce(json({ office: "state-rep" }));
    const loader = new DataLoader("https://example.test/", fetcher);
    const failure = loader.load("elections/state-rep.json");
    await expect(failure).rejects.toBeInstanceOf(LoadError);
    await expect(failure).rejects.toThrow(
      "Could not load the State Representative election history (data/elections/state-rep.json): HTTP 404.",
    );
    expect(loader.has("elections/state-rep.json")).toBe(false);
    await expect(loader.load("elections/state-rep.json")).resolves.toEqual({ office: "state-rep" });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  test("network errors and bad JSON are load errors too", async () => {
    const offline = new DataLoader("https://example.test/", async () => {
      throw new TypeError("Failed to fetch");
    });
    await expect(offline.load("districts.json")).rejects.toThrow(
      "Could not load the district data (data/districts.json): Failed to fetch.",
    );
    const garbled = new DataLoader("https://example.test/", async () => new Response("<html>"));
    await expect(garbled.load("overlaps.json")).rejects.toThrow("the file is not valid JSON");
  });

  test("every file has a description", () => {
    expect(describeFile("precincts.topojson")).toBe("the precinct shapes");
    expect(describeFile("elections/us-house.json")).toBe("the U.S. House election history");
  });
});
