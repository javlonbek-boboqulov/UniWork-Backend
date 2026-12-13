import { describe, expect, it } from "vitest";

import {
  STUDY_YEAR_OPTIONS,
  UNIVERSITIES,
  appendSentence,
  bioStarters,
  studyInfo,
  studyYearLabel,
} from "./profileOptions";

describe("university and year options", () => {
  it("lists each university once", () => {
    expect(new Set(UNIVERSITIES).size).toBe(UNIVERSITIES.length);
  });

  it("lists Westminster only as WIUT", () => {
    expect(UNIVERSITIES).toContain("WIUT");
    expect(UNIVERSITIES).not.toContain("Westminster");
  });

  it("offers four bachelor's years and the master's", () => {
    expect(STUDY_YEAR_OPTIONS.map((option) => option.label)).toEqual([
      "1-kurs", "2-kurs", "3-kurs", "4-kurs", "Magistratura",
    ]);
    expect(STUDY_YEAR_OPTIONS.map((option) => Number(option.value))).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("studyYearLabel / studyInfo", () => {
  it("names bachelor's and master's years", () => {
    expect(studyYearLabel(3)).toBe("3-kurs");
    expect(studyYearLabel(5)).toBe("Magistratura");
    expect(studyYearLabel(6)).toBe("Magistratura, 2-yil");
  });

  it("is empty for missing or impossible years", () => {
    expect(studyYearLabel(null)).toBe("");
    expect(studyYearLabel(0)).toBe("");
    expect(studyYearLabel(7)).toBe("");
  });

  it("joins year and university, skipping what is missing", () => {
    expect(studyInfo(" TATU ", 2)).toBe("2-kurs · TATU");
    expect(studyInfo("INHA", null)).toBe("INHA");
    expect(studyInfo(null, 4)).toBe("4-kurs");
    expect(studyInfo("", null)).toBe("");
  });
});

describe("bioStarters", () => {
  it("builds the intro from year and university", () => {
    expect(bioStarters({ university: "TATU", studyYear: 3 })[0]).toBe("3-kurs TATU talabasiman.");
    expect(bioStarters({ university: "WIUT", studyYear: 5 })[0]).toBe("WIUT magistratura talabasiman.");
    expect(bioStarters({ studyYear: 2 })[0]).toBe("2-kurs talabasiman.");
    expect(bioStarters({})[0]).toBe("Universitet talabasiman.");
  });

  it("names up to three skills", () => {
    expect(bioStarters({ skills: ["Python", "FastAPI", "SQL", "Docker"] })[1])
      .toBe("Asosan Python, FastAPI va SQL bilan ishlayman.");
    expect(bioStarters({ skills: ["Figma"] })[1]).toBe("Asosan Figma bilan ishlayman.");
    expect(bioStarters({ skills: [] })[1]).toBe("Yangi texnologiyalarni tez o'rganaman.");
  });

  it("always gives three sentences", () => {
    expect(bioStarters({})).toHaveLength(3);
  });
});

describe("appendSentence", () => {
  it("adds after the text with one space", () => {
    expect(appendSentence("Salom.  ", "Men talabaman.")).toBe("Salom. Men talabaman.");
    expect(appendSentence("", "Men talabaman.")).toBe("Men talabaman.");
  });

  it("does not add the same sentence twice", () => {
    expect(appendSentence("Men talabaman.", "Men talabaman.")).toBe("Men talabaman.");
  });

  it("leaves the text as is when it would pass the limit", () => {
    expect(appendSentence("abc", "defg", 7)).toBe("abc");
  });
});
