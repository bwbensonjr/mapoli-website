import { describe, expect, test } from "vitest";
import { testAtlas } from "../test/fixtures";
import { buildIndex, numeralForm, search, simplify } from "./search";

const index = buildIndex(testAtlas());
const labels = (query: string) => search(index, query).map((r) => `${r.entry.kind}:${r.entry.label}`);

describe("normalization", () => {
  test("ignores case and punctuation", () => {
    expect(simplify("Governor's Council")).toBe("governors council");
    expect(simplify("Norfolk, Bristol & Plymouth")).toBe("norfolk bristol and plymouth");
  });

  test("ordinal words and numbers become numerals", () => {
    expect(numeralForm("First Suffolk")).toBe("1 suffolk");
    expect(numeralForm("1st suffolk")).toBe("1 suffolk");
    expect(numeralForm("Twenty-First Middlesex")).toBe("21 middlesex");
    expect(numeralForm("21st Middlesex")).toBe("21 middlesex");
    expect(numeralForm("Thirty-Seventh Middlesex")).toBe("37 middlesex");
    expect(numeralForm("Twentieth Middlesex")).toBe("20 middlesex");
    expect(numeralForm("twenty")).toBe("twenty");
  });
});

describe("search", () => {
  test("a partial town name finds the town first", () => {
    const results = search(index, "bost");
    expect(results[0].entry.label).toBe("Boston");
    expect(results[0].entry.detail).toBe("City or town, Suffolk County");
    expect(labels("bost")).not.toContain("municipality:West Boylston");
  });

  test("an ordinal written as a number finds both First Suffolk districts", () => {
    const results = search(index, "1st suffolk");
    expect(results.slice(0, 2).map((r) => [r.entry.id, r.entry.detail])).toEqual([
      ["state-rep/first-suffolk", "State Representative district, Adrian Madaro (D-Boston)"],
      ["state-senate/first-suffolk", "State Senate district, Nick Collins (D-Boston)"],
    ]);
    expect(results.every((r) => r.entry.id !== "state-rep/tenth-suffolk" || r.rank > 0)).toBe(true);
  });

  test("spelled-out and partly typed ordinals match", () => {
    expect(search(index, "first suffolk")[0].entry.id).toBe("state-rep/first-suffolk");
    expect(search(index, "twenty-fi")[0].entry.id).toBe("state-rep/twenty-first-middlesex");
    expect(search(index, "21")[0].entry.id).toBe("state-rep/twenty-first-middlesex");
    expect(labels("fir")).toContain("district:1st Suffolk");
  });

  test("an incumbent's last name finds their district, labeled with their name", () => {
    const results = search(index, "macgregor");
    expect(results).toHaveLength(1);
    expect(results[0].entry).toMatchObject({
      id: "state-rep/tenth-suffolk",
      kind: "incumbent",
      label: "William MacGregor",
      detail: "State Representative, 10th Suffolk (D)",
    });
  });

  test("an incumbent is described by the title of their office", () => {
    const results = search(index, "senator collins");
    expect(results[0].entry).toMatchObject({
      id: "state-senate/first-suffolk",
      kind: "incumbent",
      label: "Nick Collins",
      detail: "State Senator, 1st Suffolk (D)",
    });
  });

  test("exact matches rank before prefixes and later words", () => {
    expect(labels("lowell")[0]).toBe("municipality:Lowell");
    expect(search(index, "suffolk").map((r) => r.rank)).toEqual([2, 2, 2]);
    expect(search(index, "suffolk 10")[0].entry.id).toBe("state-rep/tenth-suffolk");
    expect(search(index, "senate first middlesex")[0].entry.id).toBe("state-senate/first-middlesex");
  });

  test("text that matches nothing returns no results", () => {
    expect(search(index, "zzzz")).toEqual([]);
    expect(search(index, "   ")).toEqual([]);
  });

  test("a senator's former House seat follows their current seat", () => {
    const results = search(index, "eldridge");
    expect(results.map((r) => [r.entry.kind, r.entry.id, r.entry.detail])).toEqual([
      ["incumbent", "state-senate/middlesex-and-worcester", "State Senator, Middlesex and Worcester (D)"],
      [
        "former",
        "state-rep/thirty-seventh-middlesex",
        "Former State Representative, 37th Middlesex (D), won 2002-2006, earlier boundaries",
      ],
    ]);
  });

  test("a former member under the current boundaries has no boundaries note", () => {
    const [result] = search(index, "pat former");
    expect(result.entry).toMatchObject({
      id: "state-senate/middlesex-and-worcester",
      kind: "former",
      detail: "Former State Senator, Middlesex and Worcester (R), won 2022",
    });
  });
});

describe("districts that contain a town", () => {
  test("a whole town name lists the districts that contain it, by office", () => {
    expect(search(index, "Watertown").map((r) => [r.entry.kind, r.entry.id, r.entry.detail])).toEqual([
      ["municipality", "city-town/watertown", "City or town, Middlesex County"],
      [
        "contains",
        "state-rep/twenty-first-middlesex",
        "State Representative, Kenneth Gordon (D-Boston), part of Watertown",
      ],
      ["contains", "state-senate/first-middlesex", "State Senate, Edward Kennedy (D-Boston), all of Watertown"],
    ]);
  });

  test("a partial town name does not list the districts", () => {
    expect(search(index, "water").map((r) => r.entry.kind)).toEqual(["municipality"]);
  });

  test("containing districts are not cut by the limit", () => {
    const results = search(index, "boston", 1);
    expect(results.map((r) => r.entry.id)).toEqual([
      "city-town/boston",
      "state-rep/first-suffolk",
      "state-rep/tenth-suffolk",
    ]);
  });

  test("a district matched by name and as containing the town appears once", () => {
    const entries = index.entries.map((e) =>
      e.id === "state-rep/twenty-first-middlesex" && e.kind === "district" ? { ...e, forms: [...e.forms, "watertown"] } : e,
    );
    const results = search({ ...index, entries }, "watertown");
    const ids = results.filter((r) => r.entry.id === "state-rep/twenty-first-middlesex");
    expect(ids).toHaveLength(1);
    expect(results.findIndex((r) => r.entry.id === "state-rep/twenty-first-middlesex")).toBe(1);
  });
});
