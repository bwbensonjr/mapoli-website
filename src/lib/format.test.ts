import { describe, expect, test } from "vitest";
import { candidateLabel, partyAbbreviation, partyAndTown } from "./format";

describe("candidate labels", () => {
  test("a candidate reads as name, party letter, and home town", () => {
    expect(candidateLabel({ name: "Thomas M. Stanley", party: "Democratic", city_town: "Waltham" })).toBe(
      "Thomas M. Stanley (D-Waltham)",
    );
    expect(partyAndTown("Republican", null)).toBe("(R)");
  });

  test("parties use ma-election-db's abbreviations, and others keep their name", () => {
    expect(["Unenrolled", "Libertarian", "Green-rainbow", "Natural Law"].map(partyAbbreviation)).toEqual([
      "U",
      "L",
      "GR",
      "NL",
    ]);
    expect(partyAbbreviation("Workers Party")).toBe("Workers Party");
  });
});
