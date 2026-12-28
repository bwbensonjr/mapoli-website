import { describe, expect, test } from "vitest";
import { candidateLabel, formatVoteShare, MISSING, partyAbbreviation, partyAndTown } from "./format";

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

describe("vote shares", () => {
  test("shares are whole percentages", () => {
    expect([1, 0.543, 0.457, 0].map(formatVoteShare)).toEqual(["100%", "54%", "46%", "0%"]);
  });

  test("near-unanimous and near-zero shares do not round to 100% or 0%", () => {
    expect(formatVoteShare(0.996)).toBe(">99%");
    expect(formatVoteShare(0.004)).toBe("<1%");
    expect(formatVoteShare(0.994)).toBe("99%");
  });

  test("a missing share reads as missing", () => {
    expect(formatVoteShare(null)).toBe(MISSING);
    expect(formatVoteShare(undefined)).toBe(MISSING);
  });
});
