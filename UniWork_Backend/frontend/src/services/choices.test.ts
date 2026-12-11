import { describe, expect, it } from "vitest";

import {
  commitMultiple,
  commitSingle,
  customValues,
  toggleMultiple,
  toggleSingle,
} from "./choices";

const options = [
  { value: "today", label: "Bugun" },
  { value: "week", label: "Shu hafta" },
];

describe("single choice", () => {
  it("selects, and clears on a second press", () => {
    expect(toggleSingle(null, "today")).toBe("today");
    expect(toggleSingle("today", "week")).toBe("week");
    expect(toggleSingle("today", "today")).toBeNull();
  });

  it("keeps the selection when required", () => {
    expect(toggleSingle("today", "today", true)).toBe("today");
  });

  it("accepts typed text, trimmed, or the option it spells", () => {
    expect(commitSingle(options, "  ertaga  kechqurun ")).toBe("ertaga kechqurun");
    expect(commitSingle(options, "bugun")).toBe("today");
    expect(commitSingle(options, "   ")).toBeNull();
  });
});

describe("multiple choice", () => {
  it("toggles values", () => {
    expect(toggleMultiple(["a"], "b")).toEqual(["a", "b"]);
    expect(toggleMultiple(["a", "b"], "a")).toEqual(["b"]);
  });

  it("adds typed text once, ignoring case", () => {
    expect(commitMultiple(options, ["Tez"], "Sifatli")).toEqual(["Tez", "Sifatli"]);
    expect(commitMultiple(options, ["Tez"], " tez ")).toEqual(["Tez"]);
    expect(commitMultiple(options, [], "Shu hafta")).toEqual(["week"]);
    expect(commitMultiple(options, ["x"], "")).toEqual(["x"]);
  });
});

describe("customValues", () => {
  it("lists only values that are not options", () => {
    expect(customValues(options, ["today", "dushanba", ""])).toEqual(["dushanba"]);
  });
});
