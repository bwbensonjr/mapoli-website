import { render, screen } from "@testing-library/svelte";
import { expect, test } from "vitest";
import { MANIFEST } from "../../test/fixtures";
import Sources from "./Sources.svelte";

test("lists the sources and the manifest's dates", () => {
  render(Sources, {
    manifest: {
      ...MANIFEST,
      known_gaps: [
        {
          id: "chelmsford-5a-5b",
          kind: "precinct-assignment",
          reason: "Chelmsford precincts 5A and 5B are swapped upstream.",
          records: [],
          treatment: "listed",
          upstream: null,
        },
      ],
    },
  });
  expect(screen.getByText("Latest election in the data").nextElementSibling).toHaveTextContent("Nov 3, 2026");
  expect(screen.getByText("Data built").nextElementSibling).toHaveTextContent("Dec 27, 2026");
  expect(screen.getByRole("link", { name: "ma-election-db" })).toHaveAttribute(
    "href",
    "https://github.com/bwbensonjr/ma-election-db",
  );
  const text = document.body.textContent ?? "";
  expect(text).toContain("American Community Survey");
  expect(text).toContain("MassGIS");
  expect(screen.getByRole("link", { name: "OpenStreetMap" })).toHaveAttribute(
    "href",
    "https://www.openstreetmap.org/copyright",
  );
  expect(screen.getByRole("link", { name: /MassGIS geocoding service/ })).toBeInTheDocument();
  expect(text).toMatch(/looks like a\s+street address is sent to it/);
  expect(text).toContain("Chelmsford precincts 5A and 5B are swapped upstream.");
});
