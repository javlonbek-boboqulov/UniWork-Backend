import { describe, expect, it } from "vitest";

import {
  OTHER_EMPTY_MESSAGE,
  commitMultiple,
  commitSingle,
  customValues,
  otherFieldProblem,
  toggleMultiple,
  toggleSingle,
} from "./choices";
import { validateBudget, validateTaskDays } from "./taskForm";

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

describe("otherFieldProblem (the form must not send a wrong 'Boshqa' value)", () => {
  it.each([
    ["budget 0", "0", validateBudget],
    ["budget 1 000 001", "1000001", validateBudget],
    ["days 0", "0", validateTaskDays],
    ["days 366", "366", validateTaskDays],
    ["days in letters", "abc", validateTaskDays],
  ])("blocks %s with the validator's message", (_, text, validate) => {
    expect(otherFieldProblem(text, validate)).toBe(validate(text));
    expect(otherFieldProblem(text, validate)).not.toBeNull();
  });

  it("blocks an empty single-choice field, so the old chip is not sent quietly", () => {
    expect(otherFieldProblem("", validateTaskDays)).toBe(OTHER_EMPTY_MESSAGE);
    expect(otherFieldProblem("   ")).toBe(OTHER_EMPTY_MESSAGE);
  });

  it("lets an empty multiple-choice field pass: it adds nothing", () => {
    expect(otherFieldProblem("", undefined, true)).toBeNull();
  });

  it("accepts values inside the limits", () => {
    expect(otherFieldProblem("250", validateBudget)).toBeNull();
    expect(otherFieldProblem(" 365 ", validateTaskDays)).toBeNull();
    expect(otherFieldProblem("dushanbadan")).toBeNull();
  });
});
